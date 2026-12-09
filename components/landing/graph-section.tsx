import { AudioLinesIcon, NetworkIcon, SearchIcon } from "lucide-react"
import Link from "next/link"

import { ArtistAvatar } from "@/components/artists/artist-avatar"
import { artistTypeLabel } from "@/components/artists/artist-type"
import { Eyebrow } from "@/components/landing/eyebrow"
import { NetworkGraph } from "@/components/landing/network-graph"
import { ReleaseCover } from "@/components/releases/release-cover"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatNumber } from "@/lib/format"
import { type Neighbourhood, pickNeighbourhood } from "@/lib/network"
import { searchHref } from "@/lib/search-query"
import type {
  Artist,
  ArtistCredit,
  Membership,
  RecordingWithCredit,
  ReleaseWithCredit,
} from "@/lib/types"
import { cn } from "@/lib/utils"

const list = new Intl.ListFormat("en", { type: "conjunction" })

const plural = (count: number, word: string) =>
  `${formatNumber(count)} ${word}${count === 1 ? "" : "s"}`

/** Crédit imprimé en texte simple, pour une ligne déjà cliquable. */
const creditText = (credits: readonly ArtistCredit[]) =>
  credits.map((credit) => credit.creditedName + credit.joinPhrase).join("")

export type GraphSectionProps = {
  stats: {
    artists: number
    releases: number
    releasesWithCover: number
    recordings: number
    credits: number
    roles: number
    memberships: number
  }
  network: Neighbourhood | null
  search: {
    query: string
    artists: Artist[]
    releases: ReleaseWithCredit[]
    recordings: RecordingWithCredit[]
    counts: { artists: number; releases: number; recordings: number }
  } | null
  roles: { code: string; label: string; count: number }[]
  releases: { release: ReleaseWithCredit; credits: number }[]
  bands: { groups: Artist[]; members: Membership[] } | null
}

/**
 * Ce que contient le graphe, carte par carte, avec les vraies données du
 * catalogue : un voisinage, une recherche, les rôles, les pochettes, un
 * groupe et ses membres. Une carte sans données n'est pas affichée.
 */
export function GraphSection(props: GraphSectionProps) {
  const { stats, network, search, roles, releases, bands } = props

  return (
    <section aria-labelledby="graph-title" className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-20">
          <div>
            <Eyebrow icon={NetworkIcon}>The graph</Eyebrow>
            <h2
              id="graph-title"
              className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              Every credit is a link.
            </h2>
          </div>
          <p className="text-pretty text-muted-foreground sm:text-lg">
            Writers, producers, engineers, featured vocalists and band members:
            each credit on each of the {formatNumber(stats.recordings)}{" "}
            recordings becomes an edge you can follow.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {network && network.first.length > 0 && (
            <NetworkCard hood={network} />
          )}
          {search && <SearchCard search={search} />}
          {roles.length > 0 && <RolesCard roles={roles} stats={stats} />}
          {releases.length > 0 && (
            <CoversCard releases={releases} stats={stats} />
          )}
          {bands && bands.members.length > 0 && (
            <BandCard bands={bands} stats={stats} />
          )}
        </div>
      </div>
    </section>
  )
}

/** Texte en bas de chaque carte, sous l'illustration. */
function CardText({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <CardHeader className="mt-auto pt-2 pb-6">
      <CardTitle>
        <h3>{title}</h3>
      </CardTitle>
      <CardDescription className="leading-relaxed text-pretty">
        {children}
      </CardDescription>
    </CardHeader>
  )
}

function NetworkCard({ hood }: { hood: Neighbourhood }) {
  const nodes = pickNeighbourhood(hood, 3)
  const closest = hood.first.slice(0, 3).map((neighbour) => neighbour.name)

  return (
    <Card className="gap-0 py-0 md:col-span-2">
      <figure className="relative">
        <div
          aria-hidden
          className="absolute inset-0 bg-radial from-primary/15 to-transparent to-60% dark:from-primary/30"
        />
        <div className="relative aspect-72/38 w-full">
          <NetworkGraph nodes={nodes} />
        </div>
        <figcaption className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 font-mono text-xs text-muted-foreground ring-1 ring-foreground/10 backdrop-blur-sm">
          <span aria-hidden className="size-1.5 rounded-full bg-chart-2" />
          {hood.center.name} · {plural(hood.total, "collaborator")}
        </figcaption>
      </figure>
      <CardText title="Explore an artist's network">
        {list.format(closest)} share the most songs with {hood.center.name}.
        Their own closest collaborators sit one ring further out, and every name
        opens its page.
      </CardText>
    </Card>
  )
}

// Mêmes libellés que les onglets de la page de recherche.
const SEARCH_TYPES = [
  { type: "artists", label: "Artists" },
  { type: "releases", label: "Releases" },
  { type: "recordings", label: "Tracks" },
] as const

function SearchCard({
  search,
}: {
  search: NonNullable<GraphSectionProps["search"]>
}) {
  const { query, artists, releases, recordings, counts } = search
  // Même ordre que l'onglet « All » : albums, morceaux, puis artistes.
  const results = [
    ...releases.map((release) => (
      <SearchResult
        key={release.release.mbid}
        href={`/releases/${release.release.mbid}`}
        media={
          <ReleaseCover
            release={release.release}
            className="size-10 rounded-lg"
          />
        }
        title={release.release.title}
        meta={creditText(release.artistCredit)}
        kind="Release"
      />
    )),
    ...recordings.map((recording) => (
      <SearchResult
        key={recording.recording.mbid}
        href={`/recordings/${recording.recording.mbid}`}
        media={
          <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <AudioLinesIcon className="size-4" />
          </span>
        }
        title={recording.recording.title}
        meta={creditText(recording.artistCredit)}
        kind="Track"
      />
    )),
    ...artists.map((artist) => (
      <SearchResult
        key={artist.mbid}
        href={`/artists/${artist.mbid}`}
        media={
          <ArtistAvatar
            type={artist.type}
            image={artist.image}
            className="size-10 rounded-full"
          />
        }
        title={artist.name}
        meta={artistTypeLabel(artist.type) ?? "Artist"}
        kind="Artist"
      />
    )),
  ]

  return (
    <Card className="gap-0 py-0">
      <div className="grid gap-3 p-4">
        <Link
          href={searchHref({ query })}
          className="flex h-10 items-center gap-2.5 rounded-full bg-muted px-4 text-sm outline-none hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <SearchIcon aria-hidden className="size-4 text-muted-foreground" />
          <span>
            <span className="sr-only">Search for </span>
            {query}
          </span>
          <span
            aria-hidden
            className="-ml-2 h-4 w-px animate-pulse bg-foreground motion-reduce:animate-none"
          />
        </Link>
        <ul
          aria-label="Results by type"
          className="flex flex-wrap gap-1.5 px-1"
        >
          {SEARCH_TYPES.map(({ type, label }) => (
            <li key={type}>
              <Link
                href={searchHref({ query, type })}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1 ring-foreground/10 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30"
              >
                {label}
                <span className="font-mono text-muted-foreground">
                  {formatNumber(counts[type])}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <ul className="grid gap-0.5">{results.slice(0, 5)}</ul>
      </div>
      <CardText title="Search everything">
        Artists, albums and tracks from one box, the closest names to what you
        typed first.
      </CardText>
    </Card>
  )
}

function SearchResult({
  href,
  media,
  title,
  meta,
  kind,
}: {
  href: string
  media: React.ReactNode
  title: string
  meta: string
  kind: string
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 rounded-2xl p-2 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <span aria-hidden className="shrink-0">
          {media}
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm font-medium">{title}</span>
          <span className="truncate text-xs text-muted-foreground">{meta}</span>
        </span>
        <span className="shrink-0 font-mono text-[0.6875rem] text-muted-foreground">
          {kind}
        </span>
      </Link>
    </li>
  )
}

/**
 * Barres horizontales, une seule série : une seule couleur (pas de couleur
 * par rang), valeur écrite à côté de chaque libellé, pas de légende.
 */
function RolesCard({
  roles,
  stats,
}: {
  roles: GraphSectionProps["roles"]
  stats: GraphSectionProps["stats"]
}) {
  const max = Math.max(1, ...roles.map((role) => role.count))

  return (
    <Card className="gap-0 py-0">
      <ul aria-label="Most credited roles" className="grid gap-3.5 p-6 pb-4">
        {roles.map((role) => (
          <li key={role.code} className="grid gap-1.5">
            <span className="flex items-baseline justify-between gap-4 text-sm">
              {role.label}
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {formatNumber(role.count)}
              </span>
            </span>
            <span
              aria-hidden
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <span
                className="block h-full rounded-full bg-primary dark:bg-chart-2"
                style={{ width: `${(role.count / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <CardText title="Credits by role">
        {formatNumber(stats.credits)} credits across {stats.roles} roles, from
        songwriting to mastering.
      </CardText>
    </Card>
  )
}

// Éventail de pochettes, dans l'ordre des releases : à gauche, au milieu
// (au-dessus des deux autres), à droite. Les côtés s'écartent quand on
// survole la carte. La plus créditée n'est pas forcément au milieu : celle
// de Donda, par exemple, est un carré noir qui passerait pour une image cassée.
const FAN = [
  "-translate-x-[70%] -rotate-10 group-hover/card:-translate-x-[85%] group-hover/card:-rotate-14",
  "z-10 -translate-y-1 group-hover/card:-translate-y-3",
  "translate-x-[70%] rotate-10 group-hover/card:translate-x-[85%] group-hover/card:rotate-14",
]

function CoversCard({
  releases,
  stats,
}: {
  releases: GraphSectionProps["releases"]
  stats: GraphSectionProps["stats"]
}) {
  const top = releases[0]

  return (
    <Card className="gap-0 py-0">
      <div className="relative flex h-56 items-center justify-center">
        <div
          aria-hidden
          className="absolute inset-0 bg-radial from-primary/10 to-transparent to-60% dark:from-primary/25"
        />
        {releases.slice(0, FAN.length).map(({ release }, index) => (
          <Link
            key={release.release.mbid}
            href={`/releases/${release.release.mbid}`}
            className={cn(
              "absolute size-32 overflow-hidden rounded-2xl shadow-lg ring-1 ring-foreground/10 transition-transform duration-500 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none dark:ring-foreground/20",
              FAN[index]
            )}
          >
            <ReleaseCover release={release.release} className="size-full" />
            <span className="sr-only">
              {release.release.title}, {creditText(release.artistCredit)}
            </span>
          </Link>
        ))}
      </div>
      <CardText title="Albums, tracklists, cover art">
        {formatNumber(stats.releases)} releases,{" "}
        {formatNumber(stats.releasesWithCover)} of them with artwork from the
        Cover Art Archive. {top.release.release.title} alone carries{" "}
        {formatNumber(top.credits)} credits.
      </CardText>
    </Card>
  )
}

// Membres autour du groupe, sur une ellipse, en % de la zone de dessin.
// Le premier en haut à gauche, puis dans le sens des aiguilles d'une montre.
function memberPosition(index: number, count: number) {
  const angle = (-3 * Math.PI) / 4 + (index * 2 * Math.PI) / count
  return { x: 50 + 34 * Math.cos(angle), y: 50 + 32 * Math.sin(angle) }
}

function BandCard({
  bands: { groups, members },
  stats,
}: {
  bands: NonNullable<GraphSectionProps["bands"]>
  stats: GraphSectionProps["stats"]
}) {
  const [group] = groups
  const shown = members.slice(0, 6)

  return (
    <Card className="gap-0 py-0">
      <div className="relative h-60">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          {shown.map(({ artist }, index) => {
            const { x, y } = memberPosition(index, shown.length)
            return (
              <line
                key={artist.mbid}
                x1={50}
                y1={50}
                x2={x}
                y2={y}
                vectorEffect="non-scaling-stroke"
                className="stroke-chart-3/45 dark:stroke-chart-2/55"
              />
            )
          })}
        </svg>
        <BandMember artist={group} x={50} y={50} main />
        {shown.map(({ artist }, index) => (
          <BandMember
            key={artist.mbid}
            artist={artist}
            {...memberPosition(index, shown.length)}
          />
        ))}
      </div>
      <CardText title="Bands and their members">
        {formatNumber(stats.memberships)} memberships link groups like{" "}
        {new Intl.ListFormat("en", { type: "disjunction" }).format(
          groups.map((g) => g.name)
        )}{" "}
        to their members.
      </CardText>
    </Card>
  )
}

function BandMember({
  artist,
  x,
  y,
  main = false,
}: {
  artist: Artist
  x: number
  y: number
  main?: boolean
}) {
  return (
    <Link
      href={`/artists/${artist.mbid}`}
      style={{ left: `${x}%`, top: `${y}%` }}
      // Décalé de la moitié de l'avatar : c'est son centre qui est en (x, y).
      className={cn(
        "group/member absolute flex w-24 -translate-x-1/2 flex-col items-center gap-1 text-center outline-none",
        main ? "-translate-y-7" : "-translate-y-5"
      )}
    >
      <ArtistAvatar
        type={artist.type}
        image={artist.image}
        className={cn(
          "size-10 rounded-full ring-2 ring-card transition-shadow group-hover/member:ring-chart-2 group-focus-visible/member:ring-ring",
          main && "size-14 ring-chart-2/60 ring-offset-2 ring-offset-card"
        )}
      />
      <span
        className={cn(
          "w-full truncate text-xs text-muted-foreground group-hover/member:text-foreground",
          // Fond de la carte derrière le nom du groupe : les traits passent dessous.
          main &&
            "w-auto max-w-full rounded-sm bg-card px-1 font-mono font-medium text-foreground uppercase"
        )}
      >
        {artist.name}
      </span>
    </Link>
  )
}
