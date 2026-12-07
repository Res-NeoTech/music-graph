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
