import { SearchXIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ArtistGrid } from "@/components/artists/artist-grid"
import { PaginationNav } from "@/components/pagination-nav"
import { RecordingList } from "@/components/recordings/recording-list"
import { ReleaseGrid } from "@/components/releases/release-grid"
import { SearchForm } from "@/components/search-form"
import { SearchSection } from "@/components/search/search-section"
import { SearchTabs, type SearchCounts } from "@/components/search/search-tabs"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  searchArtists,
  searchCounts,
  searchRecordings,
  searchReleases,
} from "@/lib/data/search"
import { pageCount, parsePage } from "@/lib/pagination"
import {
  normalizeQuery,
  parseSearchType,
  searchHref,
  type SearchType,
} from "@/lib/search-query"

type SearchPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const PAGE_SIZE = 24

const PREVIEW = { artists: 6, releases: 6, recordings: 8 }

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const query = normalizeQuery((await searchParams).q)

  return {
    title: query ? `Search: ${query}` : "Search",
    // une page par requête possible : les moteurs de recherche ne doivent
    // pas les indexer (contenu en double des pages artiste, album, morceau)
    robots: { index: false, follow: true },
  }
}

/**
 * B2 : recherche d'artistes, de releases et de morceaux.
 *
 * Tout l'état est dans l'URL (`?q=…&type=…&page=…`), lu ici côté serveur :
 * pas de JavaScript client, et chaque résultat a une adresse partageable.
 * Le formulaire de l'en-tête soumet vers cette page.
 */
export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams
  const query = normalizeQuery(params.q)
  const type = parseSearchType(params.type)
  const page = parsePage(params.page)

  if (query === "") return <SearchStart />

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-balance wrap-break-word sm:text-4xl">
          Results for “{query}”
        </h1>
        <SearchForm defaultValue={query} className="mt-6 md:hidden" />
      </header>

      {type === "all" ? (
        <AllResults query={query} />
      ) : (
        <TypeResults query={query} type={type} page={page} />
      )}
    </div>
  )
}

/** Sans requête (`/search` seul, ex. lien de l'en-tête sur mobile). */
function SearchStart() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Search
      </h1>
      <p className="mt-2 text-muted-foreground">
        Find an artist, an album or a track in the catalogue.
      </p>
      <SearchForm className="mt-8" />
    </div>
  )
}

/**
 * Onglet « All » : un aperçu de chaque type. Les trois recherches sont
 * indépendantes, donc lancées en parallèle ; leurs totaux servent aussi aux
 * onglets (pas besoin de searchCounts ici).
 */
async function AllResults({ query }: { query: string }) {
  const [artists, releases, recordings] = await Promise.all([
    searchArtists(query, 1, PREVIEW.artists),
    searchReleases(query, 1, PREVIEW.releases),
    searchRecordings(query, 1, PREVIEW.recordings),
  ])

  const counts: SearchCounts = {
    artists: artists.total,
    releases: releases.total,
    recordings: recordings.total,
  }

  return (
    <>
      <SearchTabs query={query} active="all" counts={counts} />

      {artists.total + releases.total + recordings.total === 0 ? (
        <NoResults query={query} className="mt-8" />
      ) : (
        <div className="mt-8 flex flex-col gap-12">
          {/* sections vides omises : seuls les types trouvés s'affichent */}
          {artists.total > 0 && (
            <SearchSection
              id="artists"
              title="Artists"
              total={artists.total}
              shown={artists.artists.length}
              moreHref={searchHref({ query, type: "artists" })}
            >
              <ArtistGrid artists={artists.artists} headingLevel="h3" />
            </SearchSection>
          )}
          {releases.total > 0 && (
            <SearchSection
              id="releases"
              title="Releases"
              total={releases.total}
              shown={releases.results.length}
              moreHref={searchHref({ query, type: "releases" })}
            >
              <ReleaseGrid releases={releases.results} headingLevel="h3" />
            </SearchSection>
          )}
          {recordings.total > 0 && (
            <SearchSection
              id="recordings"
              title="Tracks"
              total={recordings.total}
              shown={recordings.results.length}
              moreHref={searchHref({ query, type: "recordings" })}
            >
              <RecordingCard>
                <RecordingList recordings={recordings.results} />
              </RecordingCard>
            </SearchSection>
          )}
        </div>
      )}
    </>
  )
}

/**
 * Onglet d'un seul type, paginé. La page demandée et les totaux des trois
 * onglets sont lus en parallèle.
 */
async function TypeResults({
  query,
  type,
  page,
}: {
  query: string
  type: Exclude<SearchType, "all">
  page: number
}) {
  const [counts, results] = await Promise.all([
    searchCounts(query),
    searchPage(query, type, page),
  ])

  // Page au-delà de la dernière (`?page=9999`) → 404, comme /artists.
  // La page 1 reste valide sans résultat : elle affiche l'état vide.
  const lastPage = Math.max(pageCount(counts[type], PAGE_SIZE), 1)
  if (page > lastPage) notFound()

  return (
    <>
      <SearchTabs query={query} active={type} counts={counts} />

      {counts[type] === 0 ? (
        <NoResults query={query} type={type} className="mt-8" />
      ) : (
        <div className="mt-8">
          {results.type === "artists" && (
            <ArtistGrid artists={results.items} headingLevel="h3" />
          )}
          {results.type === "releases" && (
            <ReleaseGrid releases={results.items} headingLevel="h3" />
          )}
          {results.type === "recordings" && (
            <RecordingCard>
              <RecordingList recordings={results.items} />
            </RecordingCard>
          )}
          <PaginationNav
            page={page}
            lastPage={lastPage}
            hrefForPage={(target) => searchHref({ query, type, page: target })}
            className="mt-10"
          />
        </div>
      )}
    </>
  )
}

/**
 * Lance la recherche du type demandé. Le résultat garde son type (union
 * discriminée sur `type`) : TypeScript vérifie que chaque branche du rendu
 * reçoit le bon genre d'éléments.
 */
async function searchPage(
  query: string,
  type: Exclude<SearchType, "all">,
  page: number
) {
  switch (type) {
    case "artists": {
      const { artists } = await searchArtists(query, page, PAGE_SIZE)
      return { type, items: artists } as const
    }
    case "releases": {
      const { results } = await searchReleases(query, page, PAGE_SIZE)
      return { type, items: results } as const
    }
    case "recordings": {
      const { results } = await searchRecordings(query, page, PAGE_SIZE)
      return { type, items: results } as const
    }
  }
}

/** Cadre de la liste des morceaux, comme la tracklist d'un album. */
function RecordingCard({ children }: { children: React.ReactNode }) {
  return (
    <Card size="sm">
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const NO_RESULTS_LABEL: Record<SearchType, string> = {
  all: "results",
  artists: "artists",
  releases: "releases",
  recordings: "tracks",
}

/** « Aucun résultat » : un des critères de validation de B2. */
function NoResults({
  query,
  type = "all",
  className,
}: {
  query: string
  type?: SearchType
  className?: string
}) {
  return (
    <Empty className={className ? `border ${className}` : "border"}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchXIcon />
        </EmptyMedia>
        <EmptyTitle>
          No {NO_RESULTS_LABEL[type]} for “{query}”
        </EmptyTitle>
        <EmptyDescription>
          {type === "all"
            ? "Check the spelling or try a shorter search. Only the imported catalogue is searched, not all of MusicBrainz."
            : "Try another tab above, or check the spelling."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
