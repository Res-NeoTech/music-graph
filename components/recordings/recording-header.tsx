import { AudioLinesIcon } from "lucide-react"

import { ArtistCreditLine } from "@/components/artists/artist-credit"
import { formatDuration } from "@/lib/format"
import type { ArtistCredit, Recording } from "@/lib/types"

type RecordingHeaderProps = {
  recording: Recording
  /** crédit d'artiste du morceau (table recording_artists) */
  artists?: readonly ArtistCredit[]
}

/**
 * En-tête de la page d'un morceau : icône, titre (h1), précision, artistes et
 * durée. Même structure que ArtistHeader et ReleaseHeader ; un morceau n'a
 * pas d'image propre (la pochette appartient à la release), d'où l'icône.
 */
export function RecordingHeader({
  recording,
  artists = [],
}: RecordingHeaderProps) {
  const duration = formatDuration(recording.durationMs)

  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
      <span
        aria-hidden
        className="flex size-24 shrink-0 items-center justify-center rounded-3xl bg-primary/10 text-primary sm:size-32 dark:bg-primary/30 dark:text-primary-foreground [&>svg]:size-1/3"
      >
        <AudioLinesIcon />
      </span>
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-balance wrap-break-word sm:text-5xl">
          {recording.title}
        </h1>
        <ArtistCreditLine
          credits={artists}
          className="mt-2 text-base text-muted-foreground sm:text-lg"
        />
        {(recording.disambiguation || duration) && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {recording.disambiguation && (
              <span>{recording.disambiguation}</span>
            )}
            {recording.disambiguation && duration && <span aria-hidden>·</span>}
            {duration && <span className="tabular-nums">{duration}</span>}
          </p>
        )}
      </div>
    </header>
  )
}
