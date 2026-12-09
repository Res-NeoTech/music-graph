// Atlas de l'accueil : un artiste au centre, et autour de lui un anneau par
// morceau de distance. Fonctions pures (sans accès aux bases) : choix des
// artistes dessinés, choix du chemin mis en avant, positions dans le SVG.
// Les requêtes AQL qui fournissent les données sont dans lib/data/atlas.ts.

import type { Artist, ArtistCredit, Release } from "./types"

/** Profondeur max (CLAUDE.md : 4 niveaux) : 4 morceaux, soit 8 arêtes artiste → morceau → artiste. */
export const ATLAS_MAX_SONGS = 4

/**
 * Artistes dessinés par anneau : le centre, puis 1 à 4 morceaux de distance.
 * Somme = 150, le maximum de nœuds affichés fixé par CLAUDE.md.
 */
export const RING_QUOTAS = [1, 26, 46, 55, 22] as const

/** Rôles du crédit d'artiste : l'artiste chante ou joue sur le morceau. */
export const PERFORMER_ROLES = ["main", "featuring"]

export type AtlasArtist = {
  mbid: string
  name: string
  /**
   * Nombre de morceaux où l'artiste est crédité « main » ou « featuring ».
   * Sert à préférer les artistes les plus présents dans le catalogue.
   */
  performed: number
}

export type SharedRecording = {
  mbid: string
  title: string
  /** Les deux artistes sont crédités « main » ou « featuring » sur ce morceau. */
  bothPerform: boolean
}

/** Deux artistes crédités sur au moins un même morceau. */
export type Collaboration = {
  from: string
  to: AtlasArtist
  recordings: SharedRecording[]
}

/** Artiste candidat pour un anneau, avec ses voisins dans l'anneau précédent. */
export type Candidate = AtlasArtist & {
  parents: { mbid: string; shared: number }[]
}

export type AtlasNode = AtlasArtist & {
  /** Distance au centre, en morceaux (0 = le centre). */
  ring: number
  /** Artiste de l'anneau précédent auquel le nœud est relié (null pour le centre). */
  parent: string | null
}

export type PathStep = {
  artist: { mbid: string; name: string }
  /** Morceau qui relie cet artiste au précédent (null pour le premier). */
  recording: SharedRecording | null
}

export type AtlasPath = {
  /** Du centre vers la cible. */
  steps: PathStep[]
  /** Nombre de plus courts chemins entre les deux artistes. */
  count: number
}

export type PathDetail = {
  artist: Pick<Artist, "mbid" | "name" | "type" | "image">
  /** Artistes différents crédités avec lui sur au moins un morceau. */
  collaborators: number
  /** Morceau qui le relie à l'artiste précédent (null pour le premier). */
  link: {
    recording: { mbid: string; title: string }
    /** Crédit tel qu'imprimé : « Future feat. Drake ». */
    artistCredit: ArtistCredit[]
    /** Album où écouter le morceau : le premier avec pochette, sinon le premier. */
    release: Release | null
  } | null
}

export type Atlas = {
  center: { mbid: string; name: string }
  /** Nombre d'artistes à 0, 1, 2… morceaux du centre (au plus 4). */
  rings: number[]
  /** Nombre d'artistes dans tout le graphe. */
  totalArtists: number
  /** Artistes dessinés : 150 au plus, centre compris. */
  nodes: AtlasNode[]
  path: AtlasPath | null
}

const byMbid = (a: { mbid: string }, b: { mbid: string }) =>
  a.mbid < b.mbid ? -1 : a.mbid > b.mbid ? 1 : 0

/**
 * Collaborations de l'anneau précédent → candidats de l'anneau `ring` :
 * on garde les artistes à exactement `ring` morceaux du centre, et pour
 * chacun ses voisins de l'anneau précédent (avec le nombre de morceaux en commun).
 */
export function toCandidates(
  collaborations: Collaboration[],
  ring: number,
  songsFromCenter: (mbid: string) => number | undefined
): Candidate[] {
  const candidates = new Map<string, Candidate>()

  for (const { from, to, recordings } of collaborations) {
    if (songsFromCenter(to.mbid) !== ring) continue

    const candidate = candidates.get(to.mbid) ?? { ...to, parents: [] }
    candidate.parents.push({ mbid: from, shared: recordings.length })
    candidates.set(to.mbid, candidate)
  }

  return [...candidates.values()]
}

/**
 * Choisit les artistes d'un anneau et les relie à l'anneau précédent.
 *
 * - `forced` : artistes imposés (ceux du chemin) → artiste parent imposé ;
 * - 60 % du quota : les artistes les plus présents (`performed`) ;
 * - le reste : tirage stable dans les autres. Les MBID sont des UUID
 *   aléatoires, les trier donne un tirage au hasard qui ne change pas d'un
 *   rendu à l'autre (Math.random changerait l'image à chaque fois).
 *
 * Chaque artiste est rattaché au parent qui a le moins d'enfants, puis à
 * celui avec qui il partage le plus de morceaux : les branches restent
 * équilibrées au lieu de toutes partir du même artiste très connecté.
 */
export function pickRing(
  candidates: Candidate[],
  quota: number,
  ring: number,
  forced: ReadonlyMap<string, string> = new Map()
): AtlasNode[] {
  const isForced = (c: Candidate) => Number(forced.has(c.mbid))
  const ranked = [...candidates].sort(
    (a, b) =>
      isForced(b) - isForced(a) || b.performed - a.performed || byMbid(a, b)
  )

  const forcedCount = candidates.filter((c) => forced.has(c.mbid)).length
  const headSize = Math.max(Math.round(quota * 0.6), forcedCount)
  const head = ranked.slice(0, headSize)
  const tail = ranked
    .slice(headSize)
    .sort(byMbid)
    .slice(0, Math.max(0, quota - head.length))

  const children = new Map<string, number>()
  return [...head, ...tail].map(({ parents, ...artist }) => {
    const parent =
      forced.get(artist.mbid) ??
      [...parents].sort(
        (a, b) =>
          (children.get(a.mbid) ?? 0) - (children.get(b.mbid) ?? 0) ||
          b.shared - a.shared ||
          byMbid(a, b)
      )[0].mbid

    children.set(parent, (children.get(parent) ?? 0) + 1)
    return { ...artist, ring, parent }
  })
}

/**
 * Morceau affiché pour un lien : un morceau choisi à la main s'il relie
 * bien les deux artistes, sinon un morceau où les deux sont interprètes,
 * puis par titre (le catalogue ne dit pas quel morceau est le plus connu).
 */
export function pickRecording(
  recordings: SharedRecording[],
  preferred: readonly string[] = []
): SharedRecording {
  return [...recordings].sort(
    (a, b) =>
      Number(preferred.includes(b.mbid)) - Number(preferred.includes(a.mbid)) ||
      Number(b.bothPerform) - Number(a.bothPerform) ||
      a.title.localeCompare(b.title, "en") ||
      byMbid(a, b)
  )[0]
}

type Score = { both: number; fame: number; next: Collaboration | null }

/**
 * Plus courts chemins de `target` vers `center`.
 *
 * `links` : chaque lien va d'un artiste vers un voisin un anneau plus près
 * du centre (graphe des plus courts chemins, sans cycle). On compte tous
 * les chemins et on garde le meilleur :
 * 1. le plus de liens où les deux artistes chantent sur le morceau ;
 * 2. puis les intermédiaires les plus présents dans le catalogue.
 * Les deux critères s'additionnent lien par lien, donc le meilleur chemin
 * depuis un artiste prolonge le meilleur chemin depuis son voisin
 * (programmation dynamique, chaque artiste n'est calculé qu'une fois).
 */
export function bestShortestPath(
  links: Collaboration[],
  target: { mbid: string; name: string },
  center: { mbid: string; name: string },
  preferredRecordings: readonly string[] = []
): AtlasPath | null {
  const towardCenter = Map.groupBy(links, (link) => link.from)

  const counts = new Map<string, number>()
  const count = (mbid: string): number => {
    if (mbid === center.mbid) return 1
    if (!counts.has(mbid)) {
      const total = (towardCenter.get(mbid) ?? []).reduce(
        (sum, link) => sum + count(link.to.mbid),
        0
      )
      counts.set(mbid, total)
    }
    return counts.get(mbid)!
  }

  const scores = new Map<string, Score | null>()
  const best = (mbid: string): Score | null => {
    if (mbid === center.mbid) return { both: 0, fame: 0, next: null }
    if (scores.has(mbid)) return scores.get(mbid)!

    let result: Score | null = null
    const options = [...(towardCenter.get(mbid) ?? [])].sort((a, b) =>
      byMbid(a.to, b.to)
    )
    for (const link of options) {
      const rest = best(link.to.mbid)
      if (!rest) continue
      const score: Score = {
        both: rest.both + Number(link.recordings.some((r) => r.bothPerform)),
        fame:
          rest.fame + (link.to.mbid === center.mbid ? 0 : link.to.performed),
        next: link,
      }
      if (
        !result ||
        score.both > result.both ||
        (score.both === result.both && score.fame > result.fame)
      ) {
        result = score
      }
    }
    scores.set(mbid, result)
    return result
  }

  if (target.mbid === center.mbid || !best(target.mbid)) return null

  // Remonte de la cible vers le centre, puis retourne la liste.
  const reversed: PathStep[] = []
  let artist = target
  let link = best(target.mbid)!.next
  while (link) {
    reversed.push({
      artist,
      recording: pickRecording(link.recordings, preferredRecordings),
    })
    artist = link.to
    link = best(link.to.mbid)!.next
  }
  reversed.push({ artist: center, recording: null })

  return {
    steps: reversed.reverse().map(({ artist, recording }) => ({
      artist: { mbid: artist.mbid, name: artist.name },
      recording,
    })),
    count: count(target.mbid),
  }
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five"]

export function songsInWords(songs: number): string {
  const word = NUMBER_WORDS[songs] ?? String(songs)
  return songs === 1 ? `${word} song` : `${word} songs`
}

// ------------------------------------------------------------------ dessin

/** Rayon de chaque anneau, en unités du SVG (centre en 0,0). */
export const RING_RADII = [0, 130, 255, 375, 485] as const

/** La cible du chemin est placée en haut à droite (repère SVG : y vers le bas). */
const TARGET_ANGLE = -0.7

/** Angle de l'axe qui porte les légendes des anneaux : en bas à gauche. */
export const RING_AXIS_ANGLE = (140 * Math.PI) / 180

/**
 * Part minimale de cercle d'un artiste, selon son anneau. Sans ce minimum,
 * un artiste sans enfant dessiné aurait une part nulle et ses voisins se
 * chevaucheraient.
 */
const MIN_WEIGHT = [0, 7, 2.2, 1, 1]

/**
 * Zone où l'on peut écrire un nom : pas sous le texte de l'accueil (à
 * gauche) ni trop près du bord droit, qui sort de l'écran sur un portable.
 */
const LABEL_AREA = { minX: -380, maxX: 300, minY: -400, maxY: 400 }
const MAX_LABELS = 24

/** Geist Mono : chaque caractère fait 0,6 em. */
const MONO_CHAR = 0.6
export const LABEL_SIZE = 10.5
export const SONG_SIZE = 10.5
export const SONG_TRACKING = 0.6

export type PlacedNode = AtlasNode & {
  x: number
  y: number
  angle: number
  /** Rayon du point : selon le nombre de morceaux interprétés. */
  size: number
  /** Position sur le chemin (0 = centre), -1 hors du chemin. */
  step: number
}

export type Box = { x: number; y: number; width: number; height: number }
export type TextLabel = Box & { text: string; mbid: string }

export type AtlasLayout = {
  nodes: PlacedNode[]
  /** Liens de l'arbre (tracé SVG), un par anneau pour les animer l'un après l'autre. */
  edges: string[]
  /** Tracé du chemin, du centre vers la cible. */
  path: string | null
  /** Noms écrits à côté de certains points. */
  labels: TextLabel[]
  /** Titres des morceaux du chemin. */
  songs: TextLabel[]
}

const round = (value: number) => Math.round(value * 10) / 10

const inflate = (box: Box, by: number): Box => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + 2 * by,
  height: box.height + 2 * by,
})

function overlaps(a: Box, b: Box, gap = 4) {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  )
}

/** Boîte des noms du chemin : sous le centre, à gauche de la cible, à droite sinon. */
export function pathLabelBox(
  node: PlacedNode,
  last: boolean,
  name: string
): Box {
  const size = node.step === 0 ? 17 : 15
  const width = name.length * size * 0.52
  if (node.step === 0) {
    return { x: node.x - width / 2, y: node.y + 20, width, height: size + 4 }
  }
  if (last) {
    return { x: node.x - 14 - width, y: node.y - 26, width, height: size + 4 }
  }
  return { x: node.x + 14, y: node.y - 12, width, height: size + 4 }
}

/** Boîte de la légende d'un anneau, sur l'axe en bas à gauche. */
export function ringLegendBox(ring: number): Box {
  const r = RING_RADII[ring]
  return {
    x: r * Math.cos(RING_AXIS_ANGLE) + 10,
    y: r * Math.sin(RING_AXIS_ANGLE) + 4,
    width: 96,
    height: 33,
  }
}

/**
 * Positions de l'atlas : arbre radial. Chaque artiste reçoit une part de
 * son anneau proportionnelle à la taille de sa branche, ses enfants se
 * partagent cette part dans l'anneau suivant. Le tout est ensuite tourné
 * pour que la cible du chemin soit en haut à droite, à côté du texte.
 */
export function layoutAtlas(
  atlasNodes: AtlasNode[],
  path: AtlasPath | null
): AtlasLayout {
  const center = atlasNodes.find((n) => n.ring === 0)
  if (!center)
    return { nodes: [], edges: [], path: null, labels: [], songs: [] }

  const children = Map.groupBy(
    atlasNodes.filter((n) => n.parent !== null),
    (n) => n.parent!
  )
  const weights = new Map<string, number>()
  const weight = (node: AtlasNode): number => {
    if (!weights.has(node.mbid)) {
      const sum = (children.get(node.mbid) ?? []).reduce(
        (s, c) => s + weight(c),
        0
      )
      weights.set(node.mbid, Math.max(MIN_WEIGHT[node.ring] ?? 1, sum))
    }
    return weights.get(node.mbid)!
  }

  const angles = new Map<string, number>()
  const place = (node: AtlasNode, start: number, end: number) => {
    angles.set(node.mbid, (start + end) / 2)
    // Grandes et petites branches en alternance : les noms se répartissent mieux.
    const sorted = [...(children.get(node.mbid) ?? [])].sort(
      (a, b) => weight(b) - weight(a) || byMbid(a, b)
    )
    const order: AtlasNode[] = []
    sorted.forEach((child, i) =>
      i % 2 ? order.push(child) : order.unshift(child)
    )
    const total = order.reduce((s, c) => s + weight(c), 0)
    let angle = start
    for (const child of order) {
      const share = ((end - start) * weight(child)) / total
      place(child, angle, angle + share)
      angle += share
    }
  }
  place(center, 0, 2 * Math.PI)

  const pathMbids = path?.steps.map((s) => s.artist.mbid) ?? []
  const target = pathMbids.at(-1)
  const rotation =
    target && angles.has(target) ? TARGET_ANGLE - angles.get(target)! : 0

  const maxPerformed = Math.max(
    1,
    ...atlasNodes.filter((n) => n.ring > 0).map((n) => n.performed)
  )
  const nodes: PlacedNode[] = atlasNodes
    .filter((n) => angles.has(n.mbid))
    .map((n) => {
      const angle = angles.get(n.mbid)! + rotation
      const r = RING_RADII[n.ring]
      return {
        ...n,
        angle,
        x: round(r * Math.cos(angle)),
        y: round(r * Math.sin(angle)),
        size: round(1.6 + 4.6 * Math.sqrt(n.performed / maxPerformed)),
        step: pathMbids.indexOf(n.mbid),
      }
    })
  const byId = new Map(nodes.map((n) => [n.mbid, n]))

  // Lien radial (comme d3.linkRadial) : courbe qui part et arrive à angle droit des anneaux.
  const link = (from: PlacedNode, to: PlacedNode, move = true) => {
    const start = move ? `M${from.x} ${from.y}` : ""
    if (from.ring === 0) return `${start}L${to.x} ${to.y}`
    const mid = (RING_RADII[from.ring] + RING_RADII[to.ring]) / 2
    const c1 = `${round(mid * Math.cos(from.angle))} ${round(mid * Math.sin(from.angle))}`
    const c2 = `${round(mid * Math.cos(to.angle))} ${round(mid * Math.sin(to.angle))}`
    return `${start}C${c1} ${c2} ${to.x} ${to.y}`
  }

  const edges = RING_RADII.map(() => "")
  for (const node of nodes) {
    const parent = node.parent ? byId.get(node.parent) : undefined
    if (!parent || node.step > 0) continue
    edges[node.ring] += link(parent, node)
  }

  const pathNodes = pathMbids.map((mbid) => byId.get(mbid))
  const fullPath =
    pathNodes.every((n) => n !== undefined) && pathNodes.length > 1
  const pathD = fullPath
    ? pathNodes
        .slice(1)
        .map((node, i) => link(pathNodes[i]!, node!, i === 0))
        .join("")
    : null

  // Places réservées : légendes des anneaux (avec leur repère), noms et
  // morceaux du chemin, et le tracé du chemin lui-même.
  const reserved: Box[] = RING_RADII.slice(1).map((_, i) => {
    const box = ringLegendBox(i + 1)
    return { ...box, x: box.x - 16, width: box.width + 16 }
  })
  const songs: TextLabel[] = []
  if (fullPath && path) {
    pathNodes.forEach((node, i) => {
      reserved.push(
        inflate(pathLabelBox(node!, i === pathNodes.length - 1, node!.name), 6)
      )
      if (i === 0) return
      const previous = pathNodes[i - 1]!
      // Le tracé : un petit carré tous les 10 px le long de chaque segment.
      const length = Math.hypot(node!.x - previous.x, node!.y - previous.y)
      for (let t = 0; t <= length; t += 10) {
        const x = previous.x + ((node!.x - previous.x) * t) / length
        const y = previous.y + ((node!.y - previous.y) * t) / length
        reserved.push({ x: x - 4, y: y - 4, width: 8, height: 8 })
      }
      const recording = path.steps[i].recording
      if (!recording) return
      const text = recording.title.toUpperCase()
      const width = text.length * (SONG_SIZE * MONO_CHAR + SONG_TRACKING)
      const box: TextLabel = {
        text,
        mbid: recording.mbid,
        x: round((previous.x + node!.x) / 2 - 12 - width),
        y: round((previous.y + node!.y) / 2 - 14),
        width: round(width),
        height: 13,
      }
      songs.push(box)
      reserved.push(inflate(box, 8))
    })
  }

  // Les points aussi : un nom ne doit pas passer sur le point d'un autre artiste.
  const dot = (node: PlacedNode): Box => ({
    x: node.x - node.size - 1,
    y: node.y - node.size - 1,
    width: 2 * node.size + 2,
    height: 2 * node.size + 2,
  })

  const labels: TextLabel[] = []
  const candidates = nodes
    .filter((n) => n.step < 0 && n.ring >= 1 && n.ring <= 3)
    .sort(
      (a, b) => b.performed - a.performed || a.ring - b.ring || byMbid(a, b)
    )
  for (const node of candidates) {
    if (labels.length >= MAX_LABELS) break
    const width = node.name.length * LABEL_SIZE * MONO_CHAR + 2
    const right = Math.cos(node.angle) >= 0
    const box: TextLabel = {
      text: node.name,
      mbid: node.mbid,
      x: round(right ? node.x + 7 : node.x - 7 - width),
      y: round(node.y - 6.5),
      width: round(width),
      height: 13,
    }
    const inside =
      box.x >= LABEL_AREA.minX &&
      box.x + box.width <= LABEL_AREA.maxX &&
      box.y >= LABEL_AREA.minY &&
      box.y + box.height <= LABEL_AREA.maxY
    const blocked =
      [...reserved, ...labels].some((other) => overlaps(box, other)) ||
      nodes.some((other) => other !== node && overlaps(box, dot(other), 1))
    if (!inside || blocked) continue
    labels.push(box)
  }

  return { nodes, edges, path: pathD, labels, songs }
}
