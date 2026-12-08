export type Artist = {
    mbid: string,
    name: string,
    sortingName: string,
    type: ArtistType | null,
    country: string | null,
    startDate: string | null,
    finishDate: string | null,
    disambiguation: string | null,
    /** null : pas de photo (l'avatar affiche l'icône du type) */
    image: ArtistImage | null
}

export type Release = {
    mbid: string,
    releaseGroupMbid: string,
    title: string,
    /** null : type inconnu sur MusicBrainz (la colonne accepte NULL) */
    type: ReleaseType | null,
    releaseDate: string | null,
    hasCoverArt: boolean
}

/**
 * Un crédit d'un morceau, tel qu'affiché : table credits jointe à artists et roles.
 * Pas de recordingMbid : on lit toujours les crédits d'un morceau déjà connu.
 */
export type Credit = {
    artistMbid: string,
    artistName: string,
    roleCode: string,
    roleLabel: string,
    category: RoleCategory,
    detail: string | null
}

export type Recording = {
    mbid: string,
    title: string,
    durationMs: number | null,
    disambiguation: string | null
}

/**
 * Une appartenance à un groupe (table memberships), vue depuis un artiste :
 * `artist` est l'autre côté (un membre sur la page d'un groupe, un groupe sur
 * la page d'une personne).
 */
export type Membership = {
    artist: Artist,
    startDate: string | null,
    finishDate: string | null,
    /** instruments, voix : "lead vocals, guitar" ; null si inconnu */
    detail: string | null
}

/** Une release sur laquelle apparaît un morceau (table tracks jointe à releases). */
export type Appearance = {
    release: Release,
    discNumber: number,
    position: number
}

/**
 * Un artiste d'un crédit (table release_artists ou recording_artists) :
 * « Kanye West feat. Kid Cudi » = [{ "Kanye West", " feat. " }, { "Kid Cudi", "" }]
 */
export type ArtistCredit = {
    artistMbid: string,
    /** nom tel qu'imprimé, peut différer du nom actuel de l'artiste */
    creditedName: string,
    /** texte qui suit le nom : " & ", " feat. ", "" */
    joinPhrase: string
}

/**
 * Une release et son crédit d'artiste, pour les cartes (liste des releases,
 * page artiste, recherche) : distingue deux albums de même titre
 * (« Greatest Hits »…) et montre les collaborations.
 */
export type ReleaseWithCredit = {
    release: Release,
    artistCredit: ArtistCredit[]
}

/**
 * Un morceau et son crédit d'artiste, pour les listes de morceaux. Beaucoup
 * de titres sont partagés (« Intro », « Outro »…) : sans l'artiste, les
 * lignes seraient indiscernables.
 */
export type RecordingWithCredit = {
    recording: Recording,
    artistCredit: ArtistCredit[]
}

/** Piste d'une release (table tracks) : la place d'un morceau sur l'album. */
export type Track = {
    mbid: string,
    /** morceau joué sur cette piste, pour le lien vers sa page */
    recordingMbid: string,
    discNumber: number,
    position: number,
    /** titre tel qu'imprimé sur cette édition */
    title: string,
    durationMs: number | null
}

/** Photo de Wikimedia Commons, avec son crédit (obligatoire pour CC BY / BY-SA). */
export type ArtistImage = {
    /** nom du fichier sur Commons, sans « File: » */
    file: string,
    author: string | null,
    licence: string | null
}

export type ArtistType =
    | "person"
    | "group"
    | "orchestra"
    | "choir"
    | "character"
    | "other"

export type ReleaseType =
    | "album"
    | "ep"
    | "single"
    | "broadcast"
    | "other"
export type RoleCategory =
    | "performance"
    | "production"
    | "engineering"
    | "writing"
