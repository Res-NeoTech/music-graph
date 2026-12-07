import "server-only"
import { asc, eq } from "drizzle-orm"
import { db } from "../db/postgres/client"
import { artists, credits, recordingArtists, recordings, releases, roles, tracks } from "../db/postgres/schema"
import type { Appearance, ArtistCredit, Credit, Recording } from "../types"

export function toRecording(row: typeof recordings.$inferSelect): Recording {
    return {
        mbid: row.mbid,
        title: row.title,
        durationMs: row.durationMs,
        disambiguation: row.disambiguation,
    }
}

export async function findByMbid(mbid: string): Promise<Recording | null> {
    const [row] = await db.select().from(recordings).where(eq(recordings.mbid, mbid)).limit(1)
    return row ? toRecording(row) : null
}

/** Crédit affiché sous le titre, dans l'ordre MusicBrainz. */
export async function findArtistCredit(mbid: string): Promise<ArtistCredit[]> {
    return db
        .select({
            artistMbid: recordingArtists.artistMbid,
            creditedName: recordingArtists.creditedName,
            joinPhrase: recordingArtists.joinPhrase,
        })
        .from(recordingArtists)
        .where(eq(recordingArtists.recordingMbid, mbid))
        .orderBy(asc(recordingArtists.position))
}

/** Crédits par rôle : une ligne par (artiste, rôle). Regroupement fait par la page. */
export async function findCredits(mbid: string): Promise<Credit[]> {
    return db
        .select({
            artistMbid: credits.artistMbid,
            artistName: artists.name,
            roleCode: roles.code,
            roleLabel: roles.label,
            category: roles.category,
            detail: credits.detail,
        })
        .from(credits)
        .innerJoin(roles, eq(roles.code, credits.roleCode))
        .innerJoin(artists, eq(artists.mbid, credits.artistMbid))
        .where(eq(credits.recordingMbid, mbid))
        .orderBy(asc(roles.category), asc(roles.label), asc(artists.sortingName))
}

/** Albums sur lesquels le morceau apparaît (via la table tracks). */
export async function findAppearances(mbid: string): Promise<Appearance[]> {
    return db
        .select({
            // objet imbriqué : Drizzle renvoie directement { release: {…}, … }
            release: {
                mbid: releases.mbid,
                releaseGroupMbid: releases.releaseGroupMbid,
                title: releases.title,
                type: releases.type,
                releaseDate: releases.releaseDate,
                hasCoverArt: releases.hasCoverArt,
            },
            discNumber: tracks.discNumber,
            position: tracks.position,
        })
        .from(tracks)
        .innerJoin(releases, eq(releases.mbid, tracks.releaseMbid))
        .where(eq(tracks.recordingMbid, mbid))
        .orderBy(asc(releases.releaseDate), asc(releases.mbid))
}