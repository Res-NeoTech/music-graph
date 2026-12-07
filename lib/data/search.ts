import "server-only"

import { asc, count, desc, ilike, inArray, sql } from "drizzle-orm"

import { toArtist } from "@/lib/data/artists"
import { toRecording } from "@/lib/data/recordings"
import { toRelease } from "@/lib/data/releases"
import { db } from "@/lib/db/postgres/client"
import {
  artists,
  recordingArtists,
  recordings,
  releaseArtists,
  releases,
} from "@/lib/db/postgres/schema"
import { groupArtistCredits } from "@/lib/artist-credit"
import { containsPattern } from "@/lib/search-query"
import type {
  Artist,
  ArtistCredit,
  RecordingSearchResult,
  ReleaseSearchResult,
} from "@/lib/types"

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

  const matches = ilike(artists.name, containsPattern(query))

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
 * B2 : releases dont le titre contient `query`, avec leur crédit d'artiste.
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
): Promise<{ results: ReleaseSearchResult[]; total: number }> {
  if (query === "") return { results: [], total: 0 }

  const matches = ilike(releases.title, containsPattern(query))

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

  const credits = await findReleaseCredits(rows.map((row) => row.mbid))

  return {
    results: rows.map((row) => ({
      release: toRelease(row),
      artistCredit: credits.get(row.mbid) ?? [],
    })),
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
): Promise<{ results: RecordingSearchResult[]; total: number }> {
  if (query === "") return { results: [], total: 0 }

  const matches = ilike(recordings.title, containsPattern(query))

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

  const credits = await findRecordingCredits(rows.map((row) => row.mbid))

  return {
    results: rows.map((row) => ({
      recording: toRecording(row),
      artistCredit: credits.get(row.mbid) ?? [],
    })),
    total: totalRows[0].value,
  }
}

/**
 * Crédits d'artiste de toute une page de releases en UNE requête
 * (`release_mbid IN (…)`), au lieu d'appeler findArtistCredit pour chaque
 * résultat : 1 requête au lieu de 24 (problème « N+1 »). Triés par
 * position pour que groupArtistCredits garde l'ordre MusicBrainz.
 */
async function findReleaseCredits(
  releaseMbids: string[]
): Promise<Map<string, ArtistCredit[]>> {
  // page vide : inutile d'interroger la base
  if (releaseMbids.length === 0) return new Map()

  const rows = await db
    .select({
      ownerMbid: releaseArtists.releaseMbid,
      artistMbid: releaseArtists.artistMbid,
      creditedName: releaseArtists.creditedName,
      joinPhrase: releaseArtists.joinPhrase,
    })
    .from(releaseArtists)
    .where(inArray(releaseArtists.releaseMbid, releaseMbids))
    .orderBy(asc(releaseArtists.position))

  return groupArtistCredits(rows)
}

/** Comme findReleaseCredits, pour une page de morceaux. */
async function findRecordingCredits(
  recordingMbids: string[]
): Promise<Map<string, ArtistCredit[]>> {
  if (recordingMbids.length === 0) return new Map()

  const rows = await db
    .select({
      ownerMbid: recordingArtists.recordingMbid,
      artistMbid: recordingArtists.artistMbid,
      creditedName: recordingArtists.creditedName,
      joinPhrase: recordingArtists.joinPhrase,
    })
    .from(recordingArtists)
    .where(inArray(recordingArtists.recordingMbid, recordingMbids))
    .orderBy(asc(recordingArtists.position))

  return groupArtistCredits(rows)
}
