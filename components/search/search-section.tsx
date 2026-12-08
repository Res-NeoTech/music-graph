import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"

/**
 * Section de l'onglet « All » : un aperçu des premiers résultats d'un type,
 * et un lien vers l'onglet complet (paginé) s'il y en a davantage.
 */
export function SearchSection({
  id,
  title,
  total,
  shown,
  moreHref,
  children,
}: {
  /** identifiant du titre, pour aria-labelledby */
  id: string
  title: string
  /** nombre total de résultats de ce type */
  total: number
  /** nombre de résultats affichés dans l'aperçu */
  shown: number
  /** adresse de l'onglet complet */
  moreHref: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id={id}
          className="flex items-baseline gap-2 text-xl font-semibold tracking-tight"
        >
          {title}
          <span className="text-base font-normal text-muted-foreground tabular-nums">
            {total.toLocaleString("en-US")}
          </span>
        </h2>
        {total > shown && (
          <Link
            href={moreHref}
            className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            See all
            <span className="sr-only"> {title.toLowerCase()}</span>
            <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
