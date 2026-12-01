import Link from "next/link"

import { ArtistAvatar } from "@/components/artists/artist-avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatYearRange } from "@/lib/format"
import type { Membership } from "@/lib/types"

type MembershipListProps = {
  /** "Members" sur la page d'un groupe, "Member of" sur celle d'une personne */
  title: string
  memberships: readonly Membership[]
  /** texte si la liste est vide ; sans texte, la carte n'est pas affichée */
  emptyText?: string
}

/**
 * Appartenances à un groupe (B3 : « page artiste : membres »). Le même
 * composant sert dans les deux sens de la table memberships : membres d'un
 * groupe, ou groupes d'un membre. Chaque artiste mène à sa page par MBID.
 */
export function MembershipList({
  title,
  memberships,
  emptyText,
}: MembershipListProps) {
  if (memberships.length === 0 && !emptyText) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {memberships.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {memberships.map((membership) => (
              <MembershipRow
                key={membership.artist.mbid}
                membership={membership}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function MembershipRow({ membership }: { membership: Membership }) {
  const { artist, startDate, finishDate, detail } = membership
  const years = formatYearRange(startDate, finishDate)

  return (
    <li className="flex items-center gap-3 border-b py-2.5">
      <ArtistAvatar type={artist.type} image={artist.image} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/artists/${artist.mbid}`}
          className="font-medium wrap-break-word underline-offset-4 hover:underline"
        >
          {artist.name}
        </Link>
        {detail && (
          <p className="line-clamp-1 text-sm text-muted-foreground">{detail}</p>
        )}
      </div>
      {years && (
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
          {years}
        </span>
      )}
    </li>
  )
}
