import { AtlasHero } from "@/components/landing/atlas-hero"
import { GraphSection } from "@/components/landing/graph-section"
import { LineupSection } from "@/components/landing/lineup-section"
import { PathSection } from "@/components/landing/path-section"
import { LandingMotion } from "@/components/landing/reveal"
import { findMembers } from "@/lib/data/artists"
import { getAtlas, getPathDetails } from "@/lib/data/atlas"
import {
  findCorpusLineup,
  findLargestGroups,
  findMostCreditedReleases,
  findTopRoles,
  getCatalogueStats,
} from "@/lib/data/catalogue"
import { findNeighbourhood } from "@/lib/data/graph"
import {
  searchArtists,
  searchCounts,
  searchRecordings,
  searchReleases,
} from "@/lib/data/search"

// Exemples de l'accueil, choisis à la main. Toujours par MBID : deux artistes
// peuvent porter le même nom (il y a deux « Future » dans le catalogue).
// Le chemin et ses morceaux sont recalculés depuis le graphe : si un import
// change les données, la page affiche le nouveau plus court chemin.
const FEATURED = {
  center: "a0723a3c-4135-438e-85c5-012712144ede", // Don Toliver
  target: "f27ec8db-af05-4f36-916e-3d57f91ecf5e", // Michael Jackson
  // Morceaux affichés en priorité quand ils sont sur le chemin.
  recordings: [
    "1d568376-977d-44c9-830a-4241d1b72ca2", // Too Many Nights
    "03365c43-b4d2-4a8d-9ba9-96440afb4d66", // Life Is Good
    "5b4e4136-b739-4771-825d-7ec39558fc09", // Don’t Matter to Me
  ],
  // Carte « réseau » : un autre artiste que le centre de l'atlas.
  network: "e4a51f17-a57b-47b1-b37b-f552d0f8e9e6", // Travis Scott
  // Carte « recherche » : trouve un artiste, un album et un morceau.
  search: "astro",
}

// Page régénérée au plus une fois par jour : le graphe ne change qu'à l'import.
export const revalidate = 86400

/**
 * Une lecture qui échoue (base indisponible) fait disparaître sa section,
 * pas toute la page : l'accueil s'affiche avec ce qui a pu être lu.
 */
async function optional<T>(
  label: string,
  promise: Promise<T>
): Promise<T | null> {
  try {
    return await promise
  } catch (error) {
    console.error(`Accueil : ${label} indisponible`, error)
    return null
  }
}

/** Premiers résultats de chaque type, avec les mêmes fonctions que /search. */
async function searchSample(query: string) {
  const [artists, releases, recordings, counts] = await Promise.all([
    searchArtists(query, 1, 2),
    searchReleases(query, 1, 1),
    searchRecordings(query, 1, 2),
    searchCounts(query),
  ])
  return {
    query,
    artists: artists.artists,
    releases: releases.results,
    recordings: recordings.results,
    counts,
  }
}

/** Les deux plus grands groupes, et les membres du premier. */
async function bandSample() {
  const groups = await findLargestGroups(2)
  if (groups.length === 0) return null
  return {
    groups: groups.map(({ group }) => group),
    members: await findMembers(groups[0].group.mbid),
  }
}

export default async function HomePage() {
  const [atlas, stats, network, search, roles, releases, bands, lineup] =
    await Promise.all([
      optional(
        "atlas",
        getAtlas(FEATURED.center, FEATURED.target, FEATURED.recordings)
      ),
      optional("statistiques", getCatalogueStats()),
      optional("voisinage", findNeighbourhood(FEATURED.network, 10, 6)),
      optional("recherche", searchSample(FEATURED.search)),
      optional("rôles", findTopRoles(5)),
      optional("albums", findMostCreditedReleases(3)),
      optional("groupes", bandSample()),
      optional("corpus", findCorpusLineup()),
    ])
  // Dépend de l'atlas : lu une fois le chemin connu.
  const path = atlas?.path
    ? await optional("chemin", getPathDetails(atlas.path))
    : null

  return (
    <LandingMotion>
      <AtlasHero atlas={atlas} />

      {atlas?.path && path && path.length > 1 && (
        <PathSection steps={path} count={atlas.path.count} />
      )}

      {stats && (
        <GraphSection
          stats={stats}
          network={network}
          search={search}
          roles={roles ?? []}
          releases={releases ?? []}
          bands={bands}
        />
      )}

      {stats && lineup && lineup.length > 0 && (
        <LineupSection lineup={lineup} totalArtists={stats.artists} />
      )}
    </LandingMotion>
  )
}
