import "server-only";
import { db } from "../db/postgres/client";
import { eq, count, asc, inArray } from 'drizzle-orm'
import { releaseArtists, releases, tracks } from "../db/postgres/schema";
import { groupArtistCredits } from "../artist-credit";
import type { ArtistCredit, Release, ReleaseWithCredit, Track } from "../types"

export function toRelease(row: typeof releases.$inferSelect): Release {
    return {
        mbid: row.mbid,
        releaseGroupMbid: row.releaseGroupMbid,
        title: row.title,
        // même union que l'enum release_type de Drizzle : pas besoin de cast
        type: row.type,
        releaseDate: row.releaseDate,
        hasCoverArt: row.hasCoverArt
    }
}

export async function findByMbid(mbid: string): Promise<Release | null> {
    const result = await db
        .select()
        .from(releases)
        .where(eq(releases.mbid, mbid))
        .limit(1)

    const document = result[0]

    if (!document) {
        return null
    }

    return toRelease(document)
}

export async function findPages(page: number, pageSize: number): Promise<{ releases: ReleaseWithCredit[]; total: number }> {
    const sliceQuery = db
        .select()
        .from(releases)
        .orderBy(releases.title, releases.mbid)
        .limit(pageSize)
        .offset((page - 1) * pageSize)

    const countQuery = db.select({ value: count() }).from(releases);

    const [rows, totalRows] = await Promise.all([sliceQuery, countQuery])

    return {
        releases: await withArtistCredits(rows.map(toRelease)),
        total: totalRows[0].value
    };
}

export async function findAll(): Promise<Release[]> {
    const query = await db
        .select()
        .from(releases)
        .orderBy(releases.title, releases.mbid)

    return query.map(toRelease);
}

function toTrack(row: typeof tracks.$inferSelect): Track {
    return {
        mbid: row.mbid,
        recordingMbid: row.recordingMbid,
        discNumber: row.discNumber,
        position: row.position,
        title: row.title,
        durationMs: row.durationMs,
    }
}

/** Tracklist d'une release, dans l'ordre du disque. */
export async function findTracks(releaseMbid: string): Promise<Track[]> {
    const rows = await db
        .select()
        .from(tracks)
        .where(eq(tracks.releaseMbid, releaseMbid))
        .orderBy(asc(tracks.discNumber), asc(tracks.position))

    return rows.map(toTrack)
}
/** Crédit d'artiste de la release (« A feat. B »), dans l'ordre MusicBrainz. */
export async function findArtistCredit(releaseMbid: string): Promise<ArtistCredit[]> {
    return db
        .select({
            artistMbid: releaseArtists.artistMbid,
            creditedName: releaseArtists.creditedName,
            joinPhrase: releaseArtists.joinPhrase,
        })
        .from(releaseArtists)
        .where(eq(releaseArtists.releaseMbid, releaseMbid))
        .orderBy(asc(releaseArtists.position))
}

/**
 * Releases créditées à un artiste (table release_artists), de la plus
 * ancienne à la plus récente. La date est partielle ("2010", "2010-11-22") :
 * l'ordre du texte est aussi l'ordre chronologique. Date inconnue en dernier,
 * MBID pour un ordre stable à date égale.
 */
export async function findByArtist(artistMbid: string): Promise<ReleaseWithCredit[]> {
    const rows = await db
        .select({ release: releases })
        .from(releaseArtists)
        .innerJoin(releases, eq(releases.mbid, releaseArtists.releaseMbid))
        .where(eq(releaseArtists.artistMbid, artistMbid))
        .orderBy(asc(releases.releaseDate), asc(releases.mbid))

    return withArtistCredits(rows.map((row) => toRelease(row.release)))
}

/**
 * Crédits d'artiste de plusieurs releases en UNE requête
 * (`release_mbid IN (…)`), au lieu d'appeler findArtistCredit pour chacune :
 * 1 requête au lieu de 24 pour une page (problème « N+1 »). Triés par
 * position pour que groupArtistCredits garde l'ordre MusicBrainz.
 */
export async function findArtistCredits(releaseMbids: string[]): Promise<Map<string, ArtistCredit[]>> {
    // liste vide : inutile d'interroger la base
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

/** Ajoute à chaque release son crédit d'artiste (vide s'il n'y en a pas). */
export async function withArtistCredits(list: Release[]): Promise<ReleaseWithCredit[]> {
    const credits = await findArtistCredits(list.map((release) => release.mbid))

    return list.map((release) => ({
        release,
        artistCredit: credits.get(release.mbid) ?? [],
    }))
}
