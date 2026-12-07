import type { ArtistCredit } from "@/lib/types"

/** Ligne de release_artists ou recording_artists, avec l'élément crédité. */
export type ArtistCreditRow = ArtistCredit & {
  /** MBID de la release ou du morceau auquel appartient ce crédit */
  ownerMbid: string
}

/**
 * Regroupe les crédits d'une page de résultats par élément (release ou
 * morceau), pour les charger en une seule requête `WHERE … IN (…)` au lieu
 * d'une requête par résultat (problème « N+1 »).
 *
 * Les lignes doivent arriver triées par `position` : l'ordre est conservé
 * dans chaque groupe, et il compte (« A feat. B » ≠ « B feat. A »).
 * `ownerMbid` est retiré : la clé de la Map le porte déjà.
 */
export function groupArtistCredits(
  rows: ArtistCreditRow[]
): Map<string, ArtistCredit[]> {
  const byOwner = new Map<string, ArtistCredit[]>()

  for (const { ownerMbid, ...credit } of rows) {
    const group = byOwner.get(ownerMbid)
    if (group) group.push(credit)
    else byOwner.set(ownerMbid, [credit])
  }

  return byOwner
}
