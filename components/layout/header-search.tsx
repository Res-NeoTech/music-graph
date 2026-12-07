"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { Suspense } from "react"

import { SearchForm } from "@/components/search-form"

type HeaderSearchProps = {
  className?: string
}

/**
 * Champ de recherche de l'en-tête. Sur /search, il reprend la requête
 * courante (`q`) pour qu'on puisse la corriger sans la retaper.
 *
 * L'en-tête est dans le layout, qui ne reçoit pas `searchParams` : on lit
 * donc l'URL côté client avec useSearchParams. Ce hook exige une frontière
 * <Suspense> pour que les pages statiques restent prérendues ; en attendant,
 * le même champ est affiché vide (voir la doc Next.js de useSearchParams).
 */
export function HeaderSearch({ className }: HeaderSearchProps) {
  return (
    <Suspense fallback={<SearchForm variant="compact" className={className} />}>
      <HeaderSearchWithQuery className={className} />
    </Suspense>
  )
}

function HeaderSearchWithQuery({ className }: HeaderSearchProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const query = pathname === "/search" ? (searchParams.get("q") ?? "") : ""

  // `defaultValue` n'est lu qu'au montage : la clé recrée le champ quand la
  // requête change (nouvelle recherche, retour arrière, autre page).
  return (
    <SearchForm
      key={query}
      variant="compact"
      defaultValue={query}
      className={className}
    />
  )
}
