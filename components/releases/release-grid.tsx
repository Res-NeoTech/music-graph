import { ReleaseCard } from "@/components/releases/release-card"
import type { ReleaseWithCredit } from "@/lib/types"

/** Grille de cartes : 1 colonne sur mobile, 2 sur tablette, 3 sur écran large. */
export function ReleaseGrid({
  releases,
  headingLevel,
}: {
  releases: readonly ReleaseWithCredit[]
  /** niveau du titre de chaque carte, voir ReleaseCard */
  headingLevel?: "h2" | "h3"
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {releases.map(({ release, artistCredit }) => (
        <li key={release.mbid} className="flex">
          <ReleaseCard
            release={release}
            artistCredit={artistCredit}
            headingLevel={headingLevel}
          />
        </li>
      ))}
    </ul>
  )
}
