import Link from "next/link"
import { Fragment } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Credit, RoleCategory } from "@/lib/types"

/** Ordre d'affichage des catégories : celui de l'enum role_category. */
const CATEGORY_LABELS: Record<RoleCategory, string> = {
  performance: "Performance",
  production: "Production",
  engineering: "Engineering",
  writing: "Writing",
}

export type CreditRole = {
  code: string
  label: string
  credits: Credit[]
}

/**
 * Crédits regroupés par catégorie puis par rôle (B3 : « crédits par rôle »).
 * Catégories dans l'ordre de CATEGORY_LABELS, rôles et artistes dans l'ordre
 * reçu (le DAL trie déjà par libellé puis par nom). Catégories vides omises.
 */
export function groupCredits(
  credits: readonly Credit[]
): [RoleCategory, CreditRole[]][] {
  const categories = new Map<RoleCategory, Map<string, CreditRole>>()

  for (const credit of credits) {
    const roles = categories.get(credit.category) ?? new Map()
    const role = roles.get(credit.roleCode) ?? {
      code: credit.roleCode,
      label: credit.roleLabel,
      credits: [],
    }
    role.credits.push(credit)
    roles.set(credit.roleCode, role)
    categories.set(credit.category, roles)
  }

  return (Object.keys(CATEGORY_LABELS) as RoleCategory[])
    .filter((category) => categories.has(category))
    .map((category) => [category, [...categories.get(category)!.values()]])
}

/**
 * Crédits d'un morceau. Chaque artiste mène à sa page (par MBID), la
 * précision MusicBrainz (« bass guitar ») suit entre parenthèses.
 * Les crédits sont souvent incomplets sur MusicBrainz : on le dit plutôt que
 * d'afficher une carte vide.
 */
export function CreditList({ credits }: { credits: readonly Credit[] }) {
  const categories = groupCredits(credits)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Credits</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {categories.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No credits listed on MusicBrainz for this recording.
          </p>
        )}
        {categories.map(([category, roles]) => (
          <section key={category} aria-label={CATEGORY_LABELS[category]}>
            <h3 className="mb-2 text-sm font-medium text-muted-foreground">
              {CATEGORY_LABELS[category]}
            </h3>
            <dl className="divide-y">
              {roles.map((role) => (
                <div
                  key={role.code}
                  className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-4"
                >
                  <dt className="shrink-0 text-sm text-muted-foreground sm:w-40">
                    {role.label}
                  </dt>
                  <dd className="min-w-0 flex-1 text-pretty">
                    {role.credits.map((credit, index) => (
                      <Fragment key={credit.artistMbid}>
                        {index > 0 && ", "}
                        <Link
                          href={`/artists/${credit.artistMbid}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {credit.artistName}
                        </Link>
                        {credit.detail && (
                          <span className="text-muted-foreground">
                            {" "}
                            ({credit.detail})
                          </span>
                        )}
                      </Fragment>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </CardContent>
    </Card>
  )
}
