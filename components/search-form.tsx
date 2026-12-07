import { SearchIcon } from "lucide-react"
import Form from "next/form"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

type SearchFormProps = {
  /** Valeur initiale, ex. le `q` courant sur la page de résultats. */
  defaultValue?: string
  /**
   * `hero` : grand champ avec bouton (accueil, page de recherche).
   * `compact` : champ de la hauteur des boutons, pour l'en-tête ; pas de
   * bouton, la touche Entrée suffit à soumettre (soumission implicite HTML).
   */
  variant?: "hero" | "compact"
  className?: string
}

/**
 * B2 - Fonctionne sans JavaScript côté client : <Form> de Next.js soumet en
 * GET vers /search?q=…, avec navigation côté client une fois hydraté.
 */
export function SearchForm({
  defaultValue,
  variant = "hero",
  className,
}: SearchFormProps) {
  const isHero = variant === "hero"

  return (
    <Form action="/search" role="search" className={cn("w-full", className)}>
      <InputGroup
        className={cn(
          isHero &&
            "h-12 bg-background shadow-md ring-1 ring-foreground/10 dark:bg-card"
        )}
      >
        <InputGroupInput
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={
            isHero ? "Search an artist, album or track..." : "Search..."
          }
          aria-label="Search an artist, album or track"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={200}
          required
          className={cn(isHero && "text-base")}
        />
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        {isHero && (
          <InputGroupAddon align="inline-end" className="pr-1.5">
            <InputGroupButton type="submit" variant="default" size="sm">
              Search
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Form>
  )
}
