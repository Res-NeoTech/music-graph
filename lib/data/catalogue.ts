import "server-only"
import { count, countDistinct, desc, eq, isNotNull, sql } from "drizzle-orm"

import { toArtist } from "./artists"
import { toRelease, withArtistCredits as withReleaseCredits } from "./releases"
import { db } from "../db/postgres/client"
import {
  artists,
  credits,
  memberships,
  recordingArtists,
  recordings,
  releases,
  roles,
  tracks,
} from "../db/postgres/schema"
import type { Artist, ReleaseWithCredit } from "../types"

// Vue d'ensemble du catalogue, pour l'accueil : totaux, rôles les plus
// crédités, groupes, artistes du corpus. Lectures PostgreSQL uniquement.

export type CatalogueStats = {
  artists: number
  releases: number
  /** Releases dont la pochette est sur la Cover Art Archive. */
  releasesWithCover: number
  recordings: number
  /** Lignes de la table credits : un artiste, un rôle, un morceau. */
  credits: number
  /** Rôles différents présents dans les crédits. */
  roles: number
  memberships: number
}

export async function getCatalogueStats(): Promise<CatalogueStats> {
  const [
    [artistCount],
    [releaseCount],
    [recordingCount],
    [creditCount],
    [membershipCount],
  ] = await Promise.all([
    db.select({ value: count() }).from(artists),
    db
      .select({
        value: count(),
        withCover: count(sql`CASE WHEN ${releases.hasCoverArt} THEN 1 END`),
      })
      .from(releases),
    db.select({ value: count() }).from(recordings),
    db
      .select({ value: count(), roles: countDistinct(credits.roleCode) })
      .from(credits),
    db.select({ value: count() }).from(memberships),
  ])

  return {
    artists: artistCount.value,
    releases: releaseCount.value,
    releasesWithCover: releaseCount.withCover,
    recordings: recordingCount.value,
    credits: creditCount.value,
    roles: creditCount.roles,
    memberships: membershipCount.value,
  }
}

export type RoleCount = { code: string; label: string; count: number }

/** Les rôles les plus crédités, du plus fréquent au moins fréquent. */
export async function findTopRoles(limit: number): Promise<RoleCount[]> {
  return db
    .select({ code: roles.code, label: roles.label, count: count() })
    .from(credits)
    .innerJoin(roles, eq(roles.code, credits.roleCode))
    .groupBy(roles.code, roles.label)
    .orderBy(desc(count()), roles.code)
    .limit(limit)
}

/** Les groupes qui ont le plus de membres connus. */
export async function findLargestGroups(
  limit: number
): Promise<{ group: Artist; members: number }[]> {
  const rows = await db
    .select({ group: artists, members: count() })
    .from(memberships)
    .innerJoin(artists, eq(artists.mbid, memberships.groupMbid))
    .groupBy(artists.mbid)
    .orderBy(desc(count()), artists.sortingName)
    .limit(limit)

  return rows.map(({ group, members }) => ({ group: toArtist(group), members }))
}

export type LineupArtist = {
  mbid: string
  name: string
  /** Morceaux où l'artiste figure dans le crédit d'artiste (interprète). */
  recordings: number
}

/**
 * Artistes du corpus (ceux dont l'import a été lancé, import_status non
 * NULL), avec le nombre de morceaux qu'ils interprètent. Par nom.
 */
export async function findCorpusLineup(): Promise<LineupArtist[]> {
  return db
    .select({
      mbid: artists.mbid,
      name: artists.name,
      recordings: count(recordingArtists.recordingMbid),
    })
    .from(artists)
    .leftJoin(recordingArtists, eq(recordingArtists.artistMbid, artists.mbid))
    .where(isNotNull(artists.importStatus))
    .groupBy(artists.mbid)
    .orderBy(artists.sortingName, artists.mbid)
}

/**
 * Releases avec pochette qui ont le plus de crédits sur leurs pistes.
 * Un crédit est compté une fois par release, même si le morceau y figure
 * sur deux pistes (clé primaire de credits : morceau, artiste, rôle).
 */
export async function findMostCreditedReleases(
  limit: number
): Promise<{ release: ReleaseWithCredit; credits: number }[]> {
  const credited =
    sql<number>`count(DISTINCT (${credits.recordingMbid}, ${credits.artistMbid}, ${credits.roleCode}))`.mapWith(
      Number
    )
  const rows = await db
    .select({ release: releases, credits: credited })
    .from(releases)
    .innerJoin(tracks, eq(tracks.releaseMbid, releases.mbid))
    .innerJoin(credits, eq(credits.recordingMbid, tracks.recordingMbid))
    .where(eq(releases.hasCoverArt, true))
    .groupBy(releases.mbid)
    .orderBy(desc(credited), releases.mbid)
    .limit(limit)

  const withCredit = await withReleaseCredits(
    rows.map((row) => toRelease(row.release))
  )
  return withCredit.map((release, index) => ({
    release,
    credits: rows[index].credits,
  }))
}
