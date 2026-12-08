import Link from "next/link"

import { ArtistCreditLine } from "@/components/artists/artist-credit"
import { formatDuration } from "@/lib/format"
import type { RecordingWithCredit } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Liste de morceaux : titre, artiste, précision et durée, une ligne chacun.
 *
 * Des lignes plutôt que des cartes : un morceau n'a pas d'image, et beaucoup
 * de titres se répètent (« Intro », « Outro »…). En liste, on les compare
 * d'un coup d'œil, comme dans une tracklist.
 *
 * Contrairement à ReleaseCard, la ligne entière n'est pas un lien : le titre
 * mène au morceau et chaque nom d'artiste à sa page (ArtistCreditLine), sans
 * lien dans un lien.
 */
export function RecordingList({
  recordings,
  className,
}: {
  recordings: readonly RecordingWithCredit[]
  className?: string
}) {
  return (
    <ul className={cn("divide-y", className)}>
      {recordings.map((item) => (
        <RecordingRow key={item.recording.mbid} item={item} />
      ))}
    </ul>
  )
}

function RecordingRow({ item }: { item: RecordingWithCredit }) {
  const { recording, artistCredit } = item
  const duration = formatDuration(recording.durationMs)

  return (
    <li className="flex items-baseline gap-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="wrap-break-word">
          <Link
            href={`/recordings/${recording.mbid}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {recording.title}
          </Link>
          {/* « explicit », « live »… : distingue deux morceaux de même titre */}
          {recording.disambiguation && (
            <span className="text-sm text-muted-foreground">
              {" "}
              ({recording.disambiguation})
            </span>
          )}
        </p>
        <ArtistCreditLine
          credits={artistCredit}
          className="mt-0.5 text-sm text-muted-foreground [&_a]:font-normal [&_a]:text-muted-foreground [&_a]:hover:text-foreground"
        />
      </div>
      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
        {duration ?? "–"}
      </span>
    </li>
  )
}
