import { ExternalLinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatDuration } from "@/lib/format"
import type { Appearance, Credit, Recording } from "@/lib/types"

type RecordingFactsProps = {
  recording: Recording
  credits?: readonly Credit[]
  appearances?: readonly Appearance[]
}

/**
 * Fiche d'identité du morceau, sur le modèle de ReleaseFacts : seules les
 * informations connues sont affichées.
 */
export function RecordingFacts({
  recording,
  credits = [],
  appearances = [],
}: RecordingFactsProps) {
  // un artiste peut avoir plusieurs rôles : on compte les personnes, pas les lignes
  const contributors = new Set(credits.map((c) => c.artistMbid)).size

  const facts = [
    { label: "Length", value: formatDuration(recording.durationMs) },
    {
      label: "Releases",
      value: appearances.length > 0 ? String(appearances.length) : null,
    },
    {
      label: "Contributors",
      value: contributors > 0 ? String(contributors) : null,
    },
  ].filter((fact) => fact.value !== null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Details</h2>
        </CardTitle>
        <CardAction>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href={`https://musicbrainz.org/recording/${recording.mbid}`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            MusicBrainz
            <ExternalLinkIcon data-icon="inline-end" />
            <span className="sr-only">(opens in a new tab)</span>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-base font-medium">{value}</dd>
            </div>
          ))}
          <div className="sm:col-span-2 lg:col-span-4">
            <dt className="text-sm text-muted-foreground">MBID</dt>
            <dd className="mt-1 font-mono text-xs break-all sm:text-sm">
              {recording.mbid}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
