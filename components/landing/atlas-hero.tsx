import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

import { AtlasGraph } from "@/components/landing/atlas-graph"
import { AtlasSpin } from "@/components/landing/scroll-effects"
import { SearchForm } from "@/components/search-form"
import {
  type Atlas,
  ATLAS_MAX_SONGS,
  layoutAtlas,
  songsInWords,
} from "@/lib/atlas"
import { formatNumber } from "@/lib/format"

const nameLink =
  "rounded-sm text-primary decoration-2 underline-offset-[0.12em] outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/30 dark:text-chart-1"

/**
 * B1 - Accueil : un artiste au centre, les autres en anneaux selon le
 * nombre de morceaux qui les séparent, et un plus court chemin mis en avant.
 * Sans données (base indisponible), le texte reste et le graphe disparaît.
 */
export function AtlasHero({ atlas }: { atlas: Atlas | null }) {
  const layout = atlas ? layoutAtlas(atlas.nodes, atlas.path) : null
  const steps = atlas?.path?.steps ?? []
  const target = steps.at(-1)?.artist

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden border-b lg:h-[clamp(40rem,calc(100svh-3.5rem),56rem)]"
    >
      <div className="mx-auto flex max-w-6xl items-center px-4 pt-16 sm:px-6 lg:h-full lg:pt-0">
        <div className="max-w-md">
          <h1
            id="hero-title"
            className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl lg:leading-[1.04]"
          >
            {atlas && target ? (
              <>
                <Link
                  href={`/artists/${atlas.center.mbid}`}
                  className={nameLink}
                >
                  {atlas.center.name}
                </Link>{" "}
                is {songsInWords(steps.length - 1)} from{" "}
                <Link href={`/artists/${target.mbid}`} className={nameLink}>
                  {target.name}
                </Link>
                .
              </>
            ) : (
              "Who played with whom?"
            )}
          </h1>

          <p className="mt-6 text-base text-pretty text-muted-foreground sm:text-lg">
            {atlas
              ? `Each ring is one more song away. Of the ${formatNumber(atlas.totalArtists)} artists in the catalogue, ${formatNumber(atlas.rings.slice(1).reduce((sum, n) => sum + n, 0))} are ${songsInWords(ATLAS_MAX_SONGS)} or fewer from ${atlas.center.name}.`
              : "Music Graph maps the links between artists: who performed, produced or collaborated with whom, and how any two of them are connected."}
          </p>

          <SearchForm className="mt-8" />

          <ul className="mt-8 grid gap-2 font-mono text-xs text-muted-foreground">
            {atlas && (
              <>
                <li className="flex items-center gap-2.5 max-lg:hidden">
                  <svg
                    aria-hidden
                    viewBox="0 0 22 10"
                    className="w-5.5 fill-foreground/70"
                  >
                    <circle cx="1.5" cy="5" r="1" />
                    <circle cx="9" cy="5" r="1.75" />
                    <circle cx="18" cy="5" r="2.75" />
                  </svg>
                  dot size = songs they perform on
                </li>
                <li className="flex items-center gap-2.5 max-lg:hidden">
                  <span aria-hidden className="h-px w-5.5 bg-foreground/40" />
                  line = they share a recording
                </li>
              </>
            )}
            {atlas?.path && (
              <li className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="h-0.5 w-5.5 rounded-full bg-chart-3 dark:bg-chart-2"
                />
                shortest path, 1 of {formatNumber(atlas.path.count)}
              </li>
            )}
            <li>
              <Link
                href="/path"
                className="group inline-flex items-center gap-1.5 rounded-sm font-sans text-sm font-medium outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30 lg:mt-2"
              >
                Find the path between two artists
                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {atlas && layout && (
        <figure className="mt-6 lg:absolute lg:inset-0 lg:-z-20 lg:mt-0">
          {/* Téléphone : graphe sous le texte, recadré. Grand écran : à droite, sous le texte. */}
          <div className="relative h-104 overflow-hidden lg:static lg:h-full lg:overflow-visible">
            {/* Tourne comme un disque quand on fait défiler la page. */}
            <AtlasSpin className="absolute top-[58%] left-[38%] size-224 -translate-1/2 lg:top-1/2 lg:left-[calc(50%+16rem)] lg:size-250 xl:left-[calc(50%+20rem)] xl:size-300">
              <div
                aria-hidden
                className="absolute inset-[20%] rounded-full bg-radial from-primary/15 to-transparent to-70% dark:from-primary/35"
              />
              <AtlasGraph layout={layout} rings={atlas.rings} />
            </AtlasSpin>
          </div>

          {/* Le chemin en texte : lu par les lecteurs d'écran, visible sur téléphone. */}
          {steps.length > 1 && (
            <figcaption className="px-4 pb-12 sm:px-6 lg:sr-only">
              <ol
                aria-label="Shortest path"
                className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted-foreground"
              >
                {steps.map(({ artist, recording }) => (
                  <li key={artist.mbid} className="flex items-center gap-2">
                    {recording && (
                      <>
                        <span aria-hidden>→</span>
                        <Link
                          href={`/recordings/${recording.mbid}`}
                          className="text-primary uppercase hover:underline dark:text-chart-1"
                        >
                          {recording.title}
                        </Link>
                        <span aria-hidden>→</span>
                      </>
                    )}
                    <Link
                      href={`/artists/${artist.mbid}`}
                      className="font-sans text-sm font-medium text-foreground hover:underline"
                    >
                      {artist.name}
                    </Link>
                  </li>
                ))}
              </ol>
            </figcaption>
          )}
        </figure>
      )}

      {/* Fondu sous le texte, pour qu'il reste lisible par-dessus le graphe. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[calc(50%+6rem)] bg-linear-to-r from-background from-40% via-background/85 to-transparent lg:block"
      />
    </section>
  )
}
