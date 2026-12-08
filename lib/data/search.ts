import "server-only"

import { asc, count, desc, ilike, sql } from "drizzle-orm"

import { toArtist } from "@/lib/data/artists"
import {
  toRecording,
  withArtistCredits as withRecordingCredits,
} from "@/lib/data/recordings"
import {
  toRelease,
  withArtistCredits as withReleaseCredits,
} from "@/lib/data/releases"
import { db } from "@/lib/db/postgres/client"
import { artists, recordings, releases } from "@/lib/db/postgres/schema"
import { containsPattern } from "@/lib/search-query"
import type {
  Artist,
  RecordingWithCredit,
  ReleaseWithCredit,
} from "@/lib/types"

// Filtres, un par table : partagés par la recherche paginée et par
// searchCounts, pour que les totaux des onglets comptent exactement les
// mêmes lignes que les listes.
const artistsMatching = (query: string) =>
  ilike(artists.name, containsPattern(query))
const releasesMatching = (query: string) =>
  ilike(releases.title, containsPattern(query))
const recordingsMatching = (query: string) =>
  ilike(recordings.title, containsPattern(query))

/**
 * B2 : artistes dont le nom contient `query`, page par page.
 *
 * `query` doit déjà être nettoyée par normalizeQuery (lib/search-query.ts).
 *
 * Filtre : `name ILIKE '%query%'`, insensible à la casse. Le motif est
 * échappé par containsPattern. L'index GIN `artists_name_trgm_idx`
 * (pg_trgm) accélère ce ILIKE même avec un `%` au début, ce qu'un index
 * B-tree classique ne peut pas faire.
 *
 * Tri :
 * 1. similarity(name, query) décroissante : part des trigrammes en commun.
 *    Plus le nom est proche de la requête, plus il monte : « Drake »
 *    (1.0) passe avant « Drake Bell » pour la requête "drake".
 * 2. À score égal : les artistes du corpus d'abord (import_status non NULL),
 *    avant ceux découverts seulement via une relation.
 * 3. sorting_name puis mbid : ordre total, donc stable d'une page à
 *    l'autre (sans lui, OFFSET pourrait montrer deux fois le même artiste).
 *
 * Deux requêtes en parallèle : la page (LIMIT/OFFSET) et le total (COUNT),
 * avec le même filtre, comme findPages dans artists.ts.
 */
export async function searchArtists(
  query: string,
  page: number,
  pageSize: number
): Promise<{ artists: Artist[]; total: number }> {
  if (query === "") return { artists: [], total: 0 }

  const matches = artistsMatching(query)

  const sliceQuery = db
    .select()
    .from(artists)
    .where(matches)
    .orderBy(
      desc(sql`similarity(${artists.name}, ${query})`),
      asc(sql`${artists.importStatus} IS NULL`),
      asc(artists.sortingName),
      asc(artists.mbid)
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countQuery = db.select({ value: count() }).from(artists).where(matches)

  const [rows, totalRows] = await Promise.all([sliceQuery, countQuery])

  return {
    artists: rows.map(toArtist),
    total: totalRows[0].value,
  }
}

/**
 * B2 : releases dont le titre contient `query`, avec leur crédit d'artiste
 * (chargé en une requête pour toute la page, voir withArtistCredits).
 *
 * Même filtre et même score que searchArtists, sur `title` (index
 * `releases_title_trgm_idx`), sans le critère du corpus : les releases n'ont
 * pas de statut d'import. À score égal : titre, puis la plus récente d'abord
 * (date inconnue en dernier), puis mbid pour un ordre total.
 */
export async function searchReleases(
  query: string,
  page: number,
  pageSize: number
): Promise<{ results: ReleaseWithCredit[]; total: number }> {
  if (query === "") return { results: [], total: 0 }

  const matches = releasesMatching(query)

  const sliceQuery = db
    .select()
    .from(releases)
    .where(matches)
    .orderBy(
      desc(sql`similarity(${releases.title}, ${query})`),
      asc(releases.title),
      sql`${releases.releaseDate} DESC NULLS LAST`,
      asc(releases.mbid)
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countQuery = db.select({ value: count() }).from(releases).where(matches)

  const [rows, totalRows] = await Promise.all([sliceQuery, countQuery])

  return {
    results: await withReleaseCredits(rows.map(toRelease)),
    total: totalRows[0].value,
  }
}

/**
 * B2 : morceaux dont le titre contient `query`, avec leur crédit d'artiste
 * (sans lui, les nombreux « Intro » ou « Outro » seraient indiscernables).
 *
 * Même filtre et même score que searchArtists, sur `title` (index
 * `recordings_title_trgm_idx`), sans le critère du corpus. À score égal :
 * titre, puis mbid pour un ordre total.
 */
export async function searchRecordings(
  query: string,
  page: number,
  pageSize: number
): Promise<{ results: RecordingWithCredit[]; total: number }> {
  if (query === "") return { results: [], total: 0 }

  const matches = recordingsMatching(query)

  const sliceQuery = db
    .select()
    .from(recordings)
    .where(matches)
    .orderBy(
      desc(sql`similarity(${recordings.title}, ${query})`),
      asc(recordings.title),
      asc(recordings.mbid)
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countQuery = db
    .select({ value: count() })
    .from(recordings)
    .where(matches)

  const [rows, totalRows] = await Promise.all([sliceQuery, countQuery])

  return {
    results: await withRecordingCredits(rows.map(toRecording)),
    total: totalRows[0].value,
  }
}

/**
 * Nombre de résultats de chaque type, pour les onglets de la page de
 * recherche : sur l'onglet « Artists », on affiche aussi combien de releases
 * et de morceaux correspondent. Trois COUNT en parallèle, sans charger les
 * lignes.
 */
export async function searchCounts(
  query: string
): Promise<{ artists: number; releases: number; recordings: number }> {
  if (query === "") return { artists: 0, releases: 0, recordings: 0 }

  const [artistRows, releaseRows, recordingRows] = await Promise.all([
    db.select({ value: count() }).from(artists).where(artistsMatching(query)),
    db.select({ value: count() }).from(releases).where(releasesMatching(query)),
    db
      .select({ value: count() })
      .from(recordings)
      .where(recordingsMatching(query)),
  ])

  return {
    artists: artistRows[0].value,
    releases: releaseRows[0].value,
    recordings: recordingRows[0].value,
  }
}
