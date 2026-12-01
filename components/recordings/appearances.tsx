import Link from "next/link"

import { ReleaseCover } from "@/components/releases/release-cover"
import { ReleaseTypeBadge } from "@/components/releases/release-type"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatPartialDate } from "@/lib/format"
import type { Appearance } from "@/lib/types"

/**
 * Releases sur lesquelles apparaît le morceau, avec sa place (disque, piste).
 * C'est le chemin inverse de la tracklist : morceau → album.
 */
export function Appearances({
  appearances,
}: {
  appearances: readonly Appearance[]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Appears on</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {appearances.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This recording is not on any imported release.
          </p>
        ) : (
          <ul className="divide-y">
            {appearances.map((appearance) => (
              <AppearanceRow
                // un morceau peut figurer deux fois sur la même release
                key={`${appearance.release.mbid}-${appearance.discNumber}-${appearance.position}`}
                appearance={appearance}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function AppearanceRow({ appearance }: { appearance: Appearance }) {
  const { release, discNumber, position } = appearance
  const date = formatPartialDate(release.releaseDate)

  return (
    <li className="flex items-center gap-4 py-2.5">
      <div className="w-12 shrink-0 overflow-hidden rounded-lg ring-1 ring-foreground/5 dark:ring-foreground/10">
        <ReleaseCover release={release} size={250} />
      </div>
      <div className="min-w-0 flex-1">
        <Link
          href={`/releases/${release.mbid}`}
          className="font-medium wrap-break-word underline-offset-4 hover:underline"
        >
          {release.title}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <ReleaseTypeBadge type={release.type} />
          {date && (
            <time dateTime={release.releaseDate ?? undefined}>{date}</time>
          )}
        </div>
      </div>
      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
        {discNumber > 1 && `Disc ${discNumber} · `}Track {position}
      </span>
    </li>
  )
}
