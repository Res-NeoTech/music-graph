import "server-only"
import { aql } from "arangojs"

import { db } from "../db/arango/client"
import { COLLECTIONS } from "../db/arango/collections"
import type { Neighbourhood } from "../network"

// Lectures AQL sur les voisins d'un artiste dans le graphe (ArangoDB).

const credited = db.collection(COLLECTIONS.CREDITED_ARTISTS)

/**
 * Nombre de collaborateurs de chaque artiste : les artistes différents
 * crédités sur au moins un de ses morceaux (artiste → morceau → artiste).
 */
export async function countCollaborators(
  mbids: string[]
): Promise<Map<string, number>> {
  if (mbids.length === 0) return new Map()

  const cursor = await db.query<[string, number]>(aql`
    FOR mbid IN ${mbids}
      LET others = (
        FOR recording IN 1 OUTBOUND CONCAT(${COLLECTIONS.ARTISTS}, "/", mbid) ${credited}
          FOR other IN 1 INBOUND recording ${credited}
            FILTER other._key != mbid
            RETURN DISTINCT other._key
      )
      RETURN [mbid, LENGTH(others)]
  `)
  return new Map(await cursor.all())
}

/**
 * Voisinage d'un artiste sur deux niveaux, pour un aperçu du graphe.
 *
 * Niveau 1 : les collaborateurs du centre, triés par nombre de morceaux en
 * commun (COUNT_DISTINCT : un artiste peut avoir plusieurs rôles, donc
 * plusieurs arêtes, sur le même morceau). Niveau 2 : pour chacun des
 * `first` premiers, ses `second` principaux collaborateurs, sans le centre
 * ni les artistes déjà au niveau 1. Un même artiste peut apparaître sous
 * plusieurs parents : c'est pickNeighbourhood (lib/network.ts) qui choisit.
 */
export async function findNeighbourhood(
  center: string,
  first: number,
  second: number
): Promise<Neighbourhood | null> {
  const cursor = await db.query<Neighbourhood | null>(aql`
    LET start = DOCUMENT(CONCAT(${COLLECTIONS.ARTISTS}, "/", ${center}))
    FILTER start != null
    LET collaborators = (
      FOR recording IN 1 OUTBOUND start ${credited}
        FOR other IN 1 INBOUND recording ${credited}
          FILTER other._id != start._id
          COLLECT artist = other AGGREGATE shared = COUNT_DISTINCT(recording._key)
          SORT shared DESC, artist.name
          RETURN { mbid: artist._key, name: artist.name, shared }
    )
    LET top = SLICE(collaborators, 0, ${first})
    LET known = APPEND([start._key], top[*].mbid)
    RETURN {
      center: { mbid: start._key, name: start.name },
      total: LENGTH(collaborators),
      first: (
        FOR neighbour IN top
          LET next = (
            FOR recording IN 1 OUTBOUND CONCAT(${COLLECTIONS.ARTISTS}, "/", neighbour.mbid) ${credited}
              FOR other IN 1 INBOUND recording ${credited}
                FILTER other._key NOT IN known
                COLLECT artist = other AGGREGATE shared = COUNT_DISTINCT(recording._key)
                SORT shared DESC, artist.name
                LIMIT ${second}
                RETURN { mbid: artist._key, name: artist.name, shared }
          )
          RETURN MERGE(neighbour, { next })
      )
    }
  `)
  const [result] = await cursor.all()
  return result ?? null
}
