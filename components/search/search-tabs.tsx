import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { searchHref, type SearchType } from "@/lib/search-query"
import { cn } from "@/lib/utils"

export type SearchCounts = {
  artists: number
  releases: number
  recordings: number
}

const TABS: { type: SearchType; label: string }[] = [
  { type: "all", label: "All" },
  { type: "artists", label: "Artists" },
  { type: "releases", label: "Releases" },
  { type: "recordings", label: "Tracks" },
]

/**
 * Onglets de la page de recherche, avec le nombre de résultats de chacun.
 *
 * Des liens, pas le composant Tabs de shadcn : chaque onglet est une adresse
 * (`?type=artists`), lue par la page côté serveur. On peut donc partager ou
 * mettre en favori un onglet, et le bouton « retour » fonctionne, sans
 * JavaScript côté client. `aria-current="page"` signale l'onglet actif aux
 * lecteurs d'écran.
 */
export function SearchTabs({
  query,
  active,
  counts,
  className,
}: {
  query: string
  active: SearchType
  counts: SearchCounts
  className?: string
}) {
  const countOf = (type: SearchType) =>
    type === "all"
      ? counts.artists + counts.releases + counts.recordings
      : counts[type]

  return (
    <nav aria-label="Result types" className={cn("border-b pb-3", className)}>
      {/* défilement horizontal sur mobile plutôt qu'un retour à la ligne */}
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {TABS.map(({ type, label }) => {
          const isActive = type === active

          return (
            <li key={type} className="shrink-0">
              <Link
                href={searchHref({ query, type })}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  buttonVariants({
                    variant: isActive ? "secondary" : "ghost",
                    size: "sm",
                  }),
                  !isActive && "text-muted-foreground"
                )}
              >
                {label}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {countOf(type).toLocaleString("en-US")}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
