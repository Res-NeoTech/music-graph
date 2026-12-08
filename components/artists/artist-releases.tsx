import { Disc3Icon } from "lucide-react"

import { ReleaseGrid } from "@/components/releases/release-grid"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import type { ReleaseWithCredit } from "@/lib/types"

/**
 * Releases de l'artiste (B3 : « page artiste : albums »). Réutilise la grille
 * de la liste des releases ; les titres des cartes passent en h3, sous le h2
 * de la section.
 */
export function ArtistReleases({
  releases,
}: {
  releases: readonly ReleaseWithCredit[]
}) {
  return (
    <section aria-labelledby="artist-releases" className="flex flex-col gap-4">
      <h2
        id="artist-releases"
        className="flex items-baseline gap-2 text-xl font-semibold tracking-tight"
      >
        Releases
        {releases.length > 0 && (
          <span className="text-base font-normal text-muted-foreground tabular-nums">
            {releases.length}
          </span>
        )}
      </h2>

      {releases.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Disc3Icon />
            </EmptyMedia>
            <EmptyTitle>No releases</EmptyTitle>
            <EmptyDescription>
              No release credited to this artist has been imported. They may
              appear only as a member of a group or in song credits.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ReleaseGrid releases={releases} headingLevel="h3" />
      )}
    </section>
  )
}
