/**
 * Préparation du texte saisi pour la recherche (B2). Fonctions pures, sans
 * accès à la base : partagées par les fonctions de lib/data/search.ts et
 * testées sans PostgreSQL.
 */

/** Même limite que le champ de recherche (maxLength du formulaire). */
export const MAX_QUERY_LENGTH = 200

/**
 * Nettoie la requête lue dans l'URL (`?q=`), qui est une saisie libre :
 * - tableau (`?q=a&q=b`) → la première valeur ;
 * - espaces en trop retirés : "  daft   punk " → "daft punk" ;
 * - coupée à MAX_QUERY_LENGTH (l'URL peut être modifiée à la main).
 * Renvoie "" s'il ne reste rien à chercher.
 */
export function normalizeQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) return ""

  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH).trim()
}

/**
 * Motif ILIKE « contient » : `%texte%`.
 *
 * Dans un motif LIKE/ILIKE, `%` (n'importe quelle suite) et `_` (n'importe
 * quel caractère) sont des jokers. Sans échappement, chercher "100%" ou
 * "a_b" donnerait de faux résultats. On les préfixe donc de `\`, le
 * caractère d'échappement par défaut de PostgreSQL ; `\` lui-même est
 * échappé en premier, sinon il échapperait le caractère suivant.
 */
export function containsPattern(query: string): string {
  const escaped = query.replace(/[\\%_]/g, (char) => `\\${char}`)
  return `%${escaped}%`
}

/** Onglets de la page de recherche : tout, ou un seul type de résultat. */
export const SEARCH_TYPES = [
  "all",
  "artists",
  "releases",
  "recordings",
] as const

export type SearchType = (typeof SEARCH_TYPES)[number]

/**
 * Onglet lu dans l'URL (`?type=`). Valeur absente ou inconnue → "all" :
 * l'URL est une saisie de l'utilisateur, comme `?page=` (voir parsePage).
 */
export function parseSearchType(
  value: string | string[] | undefined
): SearchType {
  const raw = Array.isArray(value) ? value[0] : value
  return SEARCH_TYPES.find((type) => type === raw) ?? "all"
}

/**
 * Adresse d'une page de résultats. Chaque combinaison n'a qu'une adresse :
 * les valeurs par défaut (type "all", page 1) sont omises, comme pour
 * /artists (et pas aussi /artists?page=1). URLSearchParams encode la
 * requête (espaces, &, accents…).
 */
export function searchHref({
  query,
  type = "all",
  page = 1,
}: {
  query: string
  type?: SearchType
  page?: number
}): string {
  const params = new URLSearchParams({ q: query })
  if (type !== "all") params.set("type", type)
  if (page > 1) params.set("page", String(page))

  return `/search?${params}`
}
