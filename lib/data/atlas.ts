import "server-only"
import { aql } from "arangojs"
import { unstable_cache } from "next/cache"

import {
  type Atlas,
  ATLAS_MAX_SONGS,
  type AtlasNode,
  type AtlasPath,
  type PathDetail,
  bestShortestPath,
  type Collaboration,
  PERFORMER_ROLES,
  pickRing,
  RING_QUOTAS,
  toCandidates,
} from "../atlas"
import { db } from "../db/arango/client"
import { COLLECTIONS } from "../db/arango/collections"
import { findByMbids as findArtistsByMbids } from "./artists"
import { countCollaborators } from "./graph"
import {
  findAppearances,
  findArtistCredits as findRecordingArtistCredits,
} from "./recordings"

// Atlas de l'accueil : lectures AQL dans ArangoDB. La distance entre deux
// artistes se compte en morceaux : artiste → morceau → artiste, soit deux
// arêtes `credited_artists` par morceau. Les appartenances à un groupe
// (`member_of`) ne comptent pas : ce ne sont pas des morceaux.

const credited = db.collection(COLLECTIONS.CREDITED_ARTISTS)

const artistId = (mbid: string) => `${COLLECTIONS.ARTISTS}/${mbid}`

type Reachable = { name: string; songs: number }

/**
 * Parcours en largeur depuis le centre, 4 morceaux au plus (8 arêtes).
 * `uniqueVertices: "global"` : chaque sommet n'est visité qu'une fois, au
 * plus court ; la longueur du chemin donne donc la distance.
 */
async function findReachable(center: string): Promise<Map<string, Reachable>> {
  const cursor = await db.query<[string, string, number]>(aql`
    FOR v, e, p IN 2..${2 * ATLAS_MAX_SONGS} ANY ${artistId(center)} ${credited}
      OPTIONS { order: "bfs", uniqueVertices: "global" }
      FILTER IS_SAME_COLLECTION(${COLLECTIONS.ARTISTS}, v)
      RETURN [v._key, v.name, LENGTH(p.edges) / 2]
  `)
  const rows = await cursor.all()
  return new Map(rows.map(([mbid, name, songs]) => [mbid, { name, songs }]))
}

/** Nom du centre et nombre total d'artistes du graphe. */
async function findCenter(
  center: string
): Promise<{ name: string | null; total: number }> {
  const cursor = await db.query<{ name: string | null; total: number }>(aql`
    RETURN {
      name: DOCUMENT(${artistId(center)}).name,
      total: COLLECTION_COUNT(${COLLECTIONS.ARTISTS})
    }
  `)
  const [row] = await cursor.all()
  return row
}

/**
 * Pour chaque artiste de `mbids` : les artistes crédités sur un même
 * morceau, avec ces morceaux. Un artiste peut avoir plusieurs arêtes vers
 * un morceau (une par rôle) : le premier COLLECT les regroupe par morceau,
 * le second par paire d'artistes.
 */
async function findCollaborations(mbids: string[]): Promise<Collaboration[]> {
  const cursor = await db.query<Collaboration>(aql`
    FOR mbid IN ${mbids}
      FOR recording, mine IN 1 OUTBOUND CONCAT(${COLLECTIONS.ARTISTS}, "/", mbid) ${credited}
        FOR other, theirs IN 1 INBOUND recording ${credited}
          FILTER other._key != mbid
          COLLECT from = mbid, to = other, rec = recording
            AGGREGATE both = MAX(mine.role IN ${PERFORMER_ROLES} AND theirs.role IN ${PERFORMER_ROLES})
          COLLECT source = from, artist = to
            INTO recordings = { mbid: rec._key, title: rec.title, bothPerform: both }
          LET performed = LENGTH(
            FOR edge IN ${credited}
              FILTER edge._from == artist._id AND edge.role IN ${PERFORMER_ROLES}
              RETURN 1
          )
          RETURN {
            from: source,
            to: { mbid: artist._key, name: artist.name, performed },
            recordings
          }
  `)
  return cursor.all()
}

/**
 * Plus court chemin du centre vers la cible. On part de la cible et on
 * recule d'un anneau à chaque étape, en ne gardant que les voisins un
 * morceau plus près du centre : on obtient tous les plus courts chemins,
 * puis bestShortestPath en choisit un.
 */
async function findPath(
  center: { mbid: string; name: string },
  targetMbid: string,
  reachable: Map<string, Reachable>,
  preferredRecordings: readonly string[]
): Promise<AtlasPath | null> {
  const target = reachable.get(targetMbid)
  if (!target) return null

  const songsFromCenter = (mbid: string) =>
    mbid === center.mbid ? 0 : reachable.get(mbid)?.songs

  const links: Collaboration[] = []
  let layer = [targetMbid]
  for (let ring = target.songs; ring >= 1; ring--) {
    const closer = (await findCollaborations(layer)).filter(
      (link) => songsFromCenter(link.to.mbid) === ring - 1
    )
    links.push(...closer)
    layer = [...new Set(closer.map((link) => link.to.mbid))]
  }

  return bestShortestPath(
    links,
    { mbid: targetMbid, name: target.name },
    center,
    preferredRecordings
  )
}

async function buildAtlas(
  centerMbid: string,
  targetMbid: string | null,
  preferredRecordings: string[]
): Promise<Atlas | null> {
  const [reachable, { name, total }] = await Promise.all([
    findReachable(centerMbid),
    findCenter(centerMbid),
  ])
  if (name === null) return null

  const center = { mbid: centerMbid, name }
  const rings = [1]
  for (const { songs } of reachable.values())
    rings[songs] = (rings[songs] ?? 0) + 1

  const path = targetMbid
    ? await findPath(center, targetMbid, reachable, preferredRecordings)
    : null

  // Les artistes du chemin sont imposés dans leur anneau, reliés à l'artiste précédent.
  const forced = new Map(
    path?.steps
      .slice(1)
      .map((step, i) => [step.artist.mbid, path.steps[i].artist.mbid])
  )

  // Un anneau après l'autre : les candidats de l'anneau n sont les voisins
  // des artistes retenus dans l'anneau n − 1.
  let previous: AtlasNode[] = [
    { ...center, performed: 0, ring: 0, parent: null },
  ]
  const nodes = [...previous]
  for (let ring = 1; ring <= ATLAS_MAX_SONGS; ring++) {
    const collaborations = await findCollaborations(previous.map((n) => n.mbid))
    const candidates = toCandidates(
      collaborations,
      ring,
      (mbid) => reachable.get(mbid)?.songs
    )
    previous = pickRing(candidates, RING_QUOTAS[ring], ring, forced)
    nodes.push(...previous)
  }

  return {
    center,
    rings,
    totalArtists: total,
    nodes,
    path,
  }
}

/**
 * Données de l'atlas. Le calcul fait un parcours de presque tout le graphe
 * (environ une seconde) : le résultat est mis en cache un jour, le graphe
 * ne change qu'au prochain import. `revalidateTag("atlas")` le recalcule.
 */
export const getAtlas = unstable_cache(buildAtlas, ["atlas"], {
  revalidate: 86400,
  tags: ["atlas"],
})

/**
 * Le chemin de l'atlas, étape par étape, pour la section qui le détaille :
 * photo et type des artistes (PostgreSQL), nombre de collaborateurs
 * (ArangoDB), crédit et album de chaque morceau (PostgreSQL). Quatre
 * lectures indépendantes, lancées en parallèle.
 */
export async function getPathDetails(path: AtlasPath): Promise<PathDetail[]> {
  const artistMbids = path.steps.map((step) => step.artist.mbid)
  const recordingMbids = path.steps.flatMap((step) =>
    step.recording ? [step.recording.mbid] : []
  )

  const [artists, collaborators, artistCredits, appearances] =
    await Promise.all([
      findArtistsByMbids(artistMbids),
      countCollaborators(artistMbids),
      findRecordingArtistCredits(recordingMbids),
      Promise.all(recordingMbids.map((mbid) => findAppearances(mbid))),
    ])
  const releaseOf = new Map(
    recordingMbids.map((mbid, index) => {
      const releases = appearances[index].map(
        (appearance) => appearance.release
      )
      return [
        mbid,
        releases.find((release) => release.hasCoverArt) ?? releases[0] ?? null,
      ]
    })
  )

  return path.steps.map(({ artist, recording }) => ({
    artist: artists.get(artist.mbid) ?? { ...artist, type: null, image: null },
    collaborators: collaborators.get(artist.mbid) ?? 0,
    link: recording
      ? {
          recording: { mbid: recording.mbid, title: recording.title },
          artistCredit: artistCredits.get(recording.mbid) ?? [],
          release: releaseOf.get(recording.mbid) ?? null,
        }
      : null,
  }))
}
