import { RouteIcon } from "lucide-react"
import Link from "next/link"
import { Fragment } from "react"

import { ArtistAvatar } from "@/components/artists/artist-avatar"
import { ArtistCreditLine } from "@/components/artists/artist-credit"
import { Eyebrow } from "@/components/landing/eyebrow"
import { Reveal, Stagger, StaggerItem } from "@/components/landing/reveal"
import { ScrollRail } from "@/components/landing/scroll-effects"
import { ReleaseCover } from "@/components/releases/release-cover"
import { Card } from "@/components/ui/card"
import { type PathDetail, songsInWords } from "@/lib/atlas"
import { formatNumber } from "@/lib/format"

const names = new Intl.ListFormat("en", { type: "conjunction" })

/**
 * Le chemin de l'atlas, déplié : la phrase du haut de page (« A est à trois
 * morceaux de B ») avec ses preuves. Chaque morceau ouvre sa page et ses
 * crédits complets, chaque artiste la sienne.
 */
export function PathSection({
  steps,
  count,
}: {
  steps: PathDetail[]
  /** Nombre de plus courts chemins entre les deux extrémités. */
  count: number
}) {
  const from = steps[0].artist
  const to = steps[steps.length - 1].artist
  const via = steps.slice(1, -1).map((step) => step.artist.name)
  const songs = steps.length - 1

  return (
    <section
      aria-labelledby="path-title"
      className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,33rem)] lg:items-center lg:gap-20 lg:py-28"
    >
      <Reveal>
        <Eyebrow icon={RouteIcon}>Shortest path</Eyebrow>
        <h2
          id="path-title"
          className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
        >
          Every step is a song you can open.
        </h2>
        <p className="mt-5 text-pretty text-muted-foreground sm:text-lg">
          Two artists are linked when they are credited on the same recording.{" "}
          {via.length > 0
            ? `From ${from.name} to ${to.name}, the chain runs through ${names.format(via)}.`
            : `${from.name} and ${to.name} share a song.`}{" "}
          {count > 1 &&
            `It is one of ${formatNumber(count)} chains of ${songsInWords(songs)}.`}
        </p>
        <p className="mt-4 text-pretty text-muted-foreground sm:text-lg">
          Open a song to see everyone credited on it, from the writers to the
          mixing engineer.
        </p>
      </Reveal>

      <Card className="gap-0 py-0">
        <div className="relative">
          {/* Trait du chemin, dessiné au défilement, du centre du premier
              avatar (24 + 20 px) à celui du dernier (24 + 44 − 20 px). */}
          <ScrollRail className="absolute top-11 bottom-12 left-11 w-0.5 -translate-x-1/2 rounded-full bg-linear-to-b from-chart-2 to-chart-3" />
          <Stagger
            as="ol"
            interval={0.12}
            aria-label={`Shortest path from ${from.name} to ${to.name}`}
          >
            {steps.map((step, index) => (
              <Fragment key={step.artist.mbid}>
                {step.link && <SongStep link={step.link} />}
                <ArtistStep
                  step={step}
                  role={
                    index === 0
                      ? "Start"
                      : index === steps.length - 1
                        ? "Destination"
                        : null
                  }
                />
              </Fragment>
            ))}
          </Stagger>
        </div>
        <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-6 py-4 font-mono text-xs whitespace-nowrap text-muted-foreground">
          <span>
            {steps.length} artists · {songsInWords(songs)}
          </span>
          {count > 1 && <span>1 of {formatNumber(count)} shortest paths</span>}
        </p>
      </Card>
    </section>
  )
}

// Rail vertical à gauche : les avatars sont posés dessus, les morceaux le
// prolongent. Même grille pour les deux types de ligne.
const row =
  "grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 px-6 first:pt-6 last:pb-6"

function ArtistStep({
  step: { artist, collaborators },
  role,
}: {
  step: PathDetail
  role: string | null
}) {
  return (
    <StaggerItem as="li" distance={10} className={row}>
      {/* relative : passe au-dessus du trait, qui est positionné. */}
      <ArtistAvatar
        type={artist.type}
        image={artist.image}
        className="relative rounded-full ring-2 ring-chart-2/50 ring-offset-2 ring-offset-card"
      />
      <div className="flex min-w-0 flex-col justify-center">
        <Link
          href={`/artists/${artist.mbid}`}
          className="truncate font-medium underline-offset-4 hover:underline"
        >
          {artist.name}
        </Link>
        <p className="text-sm text-muted-foreground">
          {role && `${role} · `}
          {formatNumber(collaborators)} collaborators
        </p>
      </div>
    </StaggerItem>
  )
}

function SongStep({ link }: { link: NonNullable<PathDetail["link"]> }) {
  const { recording, artistCredit, release } = link
  const year = release?.releaseDate?.slice(0, 4)

  return (
    <StaggerItem as="li" distance={10} className={row}>
      {/* Fond du trait : visible avant que ScrollRail ne le recouvre. */}
      <span aria-hidden className="mx-auto w-0.5 bg-foreground/10" />
      <div className="flex items-center gap-3 py-4">
        {release && (
          // Doublon du lien vers l'album plus bas : retiré du clavier et des
          // lecteurs d'écran pour ne pas l'annoncer deux fois.
          <Link
            href={`/releases/${release.mbid}`}
            tabIndex={-1}
            aria-hidden
            className="shrink-0 overflow-hidden rounded-xl shadow-sm ring-1 ring-foreground/10"
          >
            <ReleaseCover release={release} className="size-14" />
          </Link>
        )}
        <div className="min-w-0 text-sm">
          <Link
            href={`/recordings/${recording.mbid}`}
            className="font-mono text-xs tracking-wide text-chart-3 uppercase underline-offset-4 hover:underline dark:text-chart-1"
          >
            {recording.title}
          </Link>
          <ArtistCreditLine
            credits={artistCredit}
            className="text-muted-foreground"
          />
          {release && (
            <p className="truncate text-xs text-muted-foreground">
              on{" "}
              <Link
                href={`/releases/${release.mbid}`}
                className="underline-offset-4 hover:text-foreground hover:underline"
              >
                {release.title}
              </Link>
              {year && ` · ${year}`}
            </p>
          )}
        </div>
      </div>
    </StaggerItem>
  )
}
