import "server-only";
import { db } from "../db/postgres/client";
import { asc, eq, count, inArray } from 'drizzle-orm'
import { artists, memberships } from "../db/postgres/schema";
import type { Artist, ArtistType, Membership } from "../types";

/** Ligne de la table → type métier : la photo est regroupée dans un objet, ou null. */
export function toArtist(row: typeof artists.$inferSelect): Artist {
    return {
        mbid: row.mbid,
        name: row.name,
        sortingName: row.sortingName,
        type: row.type as unknown as ArtistType,
        country: row.country,
        startDate: row.startDate,
        finishDate: row.finishDate,
        disambiguation: row.disambiguation,
        image: row.imageFile
            ? { file: row.imageFile, author: row.imageAuthor, licence: row.imageLicence }
            : null
    }
}

export async function findByMbid(mbid: string): Promise<Artist | null> {
    const result = await db
        .select()
        .from(artists)
        .where(eq(artists.mbid, mbid))
        .limit(1)

    const document = result[0]

    if (!document) {
        return null
    }

    return toArtist(document)
}

/** Plusieurs artistes en une requête, indexés par MBID (ceux qui manquent sont absents). */
export async function findByMbids(mbids: string[]): Promise<Map<string, Artist>> {
    if (mbids.length === 0) return new Map()

    const rows = await db
        .select()
        .from(artists)
        .where(inArray(artists.mbid, mbids))

    return new Map(rows.map((row) => [row.mbid, toArtist(row)]))
}

export async function findPages(page: number, pageSize: number): Promise<{ artists: Artist[]; total: number }> {
    const sliceQuery = db
        .select()
        .from(artists)
        .orderBy(artists.sortingName, artists.mbid)
        .limit(pageSize)
        .offset((page - 1) * pageSize)

    const countQuery = db.select({ value: count() }).from(artists);

    const [rows, totalRows] = await Promise.all([sliceQuery, countQuery])

    return {
        artists: rows.map(toArtist),
        total: totalRows[0].value
    };
}

export async function findAll(): Promise<Artist[]> {
    const query = await db
        .select()
        .from(artists)
        .orderBy(artists.sortingName, artists.mbid)

    return query.map(toArtist);
}

/** Ligne (artiste + colonnes de memberships) → Membership. */
function toMembership(row: {
    artist: typeof artists.$inferSelect
    startDate: string | null
    finishDate: string | null
    detail: string | null
}): Membership {
    return {
        artist: toArtist(row.artist),
        startDate: row.startDate,
        finishDate: row.finishDate,
        detail: row.detail,
    }
}

/**
 * Membres d'un groupe : memberships.group_mbid = le groupe, l'artiste joint
 * est le membre. Par date d'entrée (inconnue en dernier), puis par nom.
 */
export async function findMembers(groupMbid: string): Promise<Membership[]> {
    const rows = await db
        .select({
            artist: artists,
            startDate: memberships.startDate,
            finishDate: memberships.finishDate,
            detail: memberships.detail,
        })
        .from(memberships)
        .innerJoin(artists, eq(artists.mbid, memberships.memberMbid))
        .where(eq(memberships.groupMbid, groupMbid))
        .orderBy(asc(memberships.startDate), asc(artists.sortingName))

    return rows.map(toMembership)
}

/**
 * Groupes dont l'artiste est membre : même table, lue dans l'autre sens
 * (association réflexive). Utilise l'index memberships_member_mbid_idx.
 */
export async function findGroups(memberMbid: string): Promise<Membership[]> {
    const rows = await db
        .select({
            artist: artists,
            startDate: memberships.startDate,
            finishDate: memberships.finishDate,
            detail: memberships.detail,
        })
        .from(memberships)
        .innerJoin(artists, eq(artists.mbid, memberships.groupMbid))
        .where(eq(memberships.memberMbid, memberMbid))
        .orderBy(asc(memberships.startDate), asc(artists.sortingName))

    return rows.map(toMembership)
}
