import { SproutIcon } from "lucide-react"
import Link from "next/link"

import { Eyebrow } from "@/components/landing/eyebrow"
import { SearchForm } from "@/components/search-form"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

type LineupArtist = { mbid: string; name: string; recordings: number }

// Trois tailles, comme sur une affiche de festival : les artistes qui
// interprètent le plus de morceaux en grand, les autres de plus en plus petit.
// `ranks` : rangs [début, fin[ dans le classement par nombre de morceaux.
const TIERS = [
  {
    ranks: [0, 8],
    className:
      "text-2xl font-semibold tracking-tight text-foreground sm:text-4xl",
  },
  {
    ranks: [8, 32],
    className: "text-lg font-medium text-foreground/85 sm:text-2xl",
  },
  {
    ranks: [32, Infinity],
    // Petit texte : assez foncé pour qu'un nom sur deux, pâli, reste lisible.
    className: "text-sm text-foreground/75 sm:text-base",
  },
]

/**
 * Fin de l'accueil : les artistes du corpus de départ (ceux dont l'import
 * a été lancé), chacun menant à sa page, et le champ de recherche pour
 * tous les autres.
 */
export function LineupSection({
  lineup,
  totalArtists,
}: {
  /** Par nom : l'ordre d'affichage dans chaque taille. */
  lineup: LineupArtist[]
  totalArtists: number
}) {
  // Rang par nombre de morceaux, à égalité par nom (ordre de `lineup`).
  const rank = new Map(
    [...lineup]
      .sort((a, b) => b.recordings - a.recordings)
      .map((artist, index) => [artist.mbid, index])
  )
  const tiers = TIERS.map(({ ranks: [from, to], className }) => ({
    className,
    artists: lineup.filter((artist) => {
      const position = rank.get(artist.mbid)!
      return position >= from && position < to
    }),
  }))

  return (
    <section
      aria-labelledby="lineup-title"
      className="relative isolate overflow-hidden border-t"
    >
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-radial-[ellipse_at_50%_100%] from-primary/15 to-transparent to-70% dark:from-primary/30"
      />
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-20">
          <div>
            <Eyebrow icon={SproutIcon}>Where it starts</Eyebrow>
            <h2
              id="lineup-title"
              className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              Pick an artist. Pull the thread.
            </h2>
            <p className="mt-5 text-pretty text-muted-foreground sm:text-lg">
              These {lineup.length} artists seeded the catalogue. The other{" "}
              {formatNumber(Math.max(0, totalArtists - lineup.length))} came in
              through their credits.
            </p>
          </div>
          <SearchForm />
        </div>

        <div className="mt-16 grid gap-5 text-center uppercase sm:gap-7">
          {tiers.map(
            (tier, index) =>
              tier.artists.length > 0 && (
                <ul
                  key={index}
                  className={cn(
                    "flex flex-wrap justify-center gap-x-[0.5em] gap-y-1 leading-tight",
                    tier.className
                  )}
                >
                  {tier.artists.map((artist) => (
                    <li key={artist.mbid} className="even:opacity-75">
                      <Link
                        href={`/artists/${artist.mbid}`}
                        className="rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/30 dark:hover:text-chart-1"
                      >
                        {artist.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )
          )}
        </div>
        <p className="mt-10 text-center font-mono text-xs text-muted-foreground">
          name size = songs they perform on
        </p>
      </div>
    </section>
  )
}
