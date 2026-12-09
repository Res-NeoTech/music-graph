// Aperçu du voisinage d'un artiste (carte « réseau » de l'accueil) : choix
// des nœuds puis placement sur deux ellipses. Fonctions pures, sans accès
// aux bases : lib/data/graph.ts fournit les données, network.test.ts teste.

export type Neighbour = {
  mbid: string
  name: string
  /** Morceaux différents sur lesquels les deux artistes sont crédités. */
  shared: number
}

export type Neighbourhood = {
  center: { mbid: string; name: string }
  /** Nombre total de collaborateurs du centre (pas seulement ceux renvoyés). */
  total: number
  /** Ses principaux collaborateurs, chacun avec ses propres principaux collaborateurs. */
  first: (Neighbour & { next: Neighbour[] })[]
}

export type NetworkNode = Neighbour & {
  /** 0 : le centre, 1 : ses collaborateurs, 2 : leurs collaborateurs. */
  level: 0 | 1 | 2
  /** MBID du nœud auquel il est relié (null pour le centre). */
  parent: string | null
}

/**
 * Nœuds à dessiner : le centre, tout le niveau 1, et au plus `perParent`
 * nœuds de niveau 2 sous chaque parent.
 *
 * Un artiste de niveau 2 peut collaborer avec plusieurs artistes du niveau 1
 * (un ingénieur du son présent sur tout un album, par exemple). Il n'est
 * dessiné qu'une fois, sous le parent avec qui il partage le plus de
 * morceaux ; à égalité, sous le premier, donc le plus proche du centre.
 */
export function pickNeighbourhood(
  hood: Neighbourhood,
  perParent: number
): NetworkNode[] {
  const parentOf = new Map<string, { parent: string; shared: number }>()
  for (const first of hood.first) {
    for (const next of first.next) {
      const current = parentOf.get(next.mbid)
      if (!current || next.shared > current.shared) {
        parentOf.set(next.mbid, { parent: first.mbid, shared: next.shared })
      }
    }
  }

  const nodes: NetworkNode[] = [
    { ...hood.center, shared: 0, level: 0, parent: null },
  ]
  for (const { mbid, name, shared } of hood.first) {
    nodes.push({ mbid, name, shared, level: 1, parent: hood.center.mbid })
  }
  for (const first of hood.first) {
    const children = first.next
      .filter((next) => parentOf.get(next.mbid)?.parent === first.mbid)
      .slice(0, perParent)
    for (const child of children) {
      nodes.push({ ...child, level: 2, parent: first.mbid })
    }
  }
  return nodes
}

// ------------------------------------------------------------- placement

/** Zone de dessin, centrée sur le centre du graphe (viewBox du SVG). */
export const NETWORK_VIEW = { width: 720, height: 380 }

/** Demi-axes des deux ellipses : plus larges que hautes, comme la carte. */
const ELLIPSES = {
  1: { x: 170, y: 100 },
  2: { x: 310, y: 165 },
} as const

/** Part de l'angle d'un parent occupée par ses enfants (le reste sépare les groupes). */
const CHILD_SPREAD = 0.8

export type PlacedNetworkNode = NetworkNode & {
  x: number
  y: number
  /** Rayon du point, en unités du viewBox. */
  r: number
}

export type NetworkEdge = {
  /** MBID de l'enfant : un seul parent par nœud, donc une arête par enfant. */
  id: string
  level: 1 | 2
  /** Chemin SVG : courbe quadratique, légèrement incurvée. */
  d: string
}

export type NetworkLabel = {
  mbid: string
  text: string
  x: number
  y: number
  anchor: "start" | "middle" | "end"
}

export type NetworkLayout = {
  nodes: PlacedNetworkNode[]
  edges: NetworkEdge[]
  labels: NetworkLabel[]
}

const round = (value: number) => Math.round(value * 10) / 10

/** Courbe de a vers b, dont le milieu est décalé de `bend` × la longueur. */
function curve(
  a: { x: number; y: number },
  b: { x: number; y: number },
  bend = 0.12
) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const cx = (a.x + b.x) / 2 - dy * bend
  const cy = (a.y + b.y) / 2 + dx * bend
  return `M${round(a.x)} ${round(a.y)}Q${round(cx)} ${round(cy)} ${round(b.x)} ${round(b.y)}`
}

/**
 * Place le centre en (0, 0), le niveau 1 à intervalles réguliers sur la
 * petite ellipse et les enfants de chaque parent en éventail autour de
 * l'angle de leur parent, sur la grande ellipse. La taille des points du
 * niveau 1 suit le nombre de morceaux partagés avec le centre (racine
 * carrée : c'est la surface du point qui est proportionnelle).
 *
 * Seuls les noms du niveau 1 sont écrits, à l'extérieur du point : à
 * droite sur le côté droit, à gauche sur le côté gauche, au-dessus ou
 * au-dessous en haut et en bas.
 */
export function layoutNetwork(nodes: NetworkNode[]): NetworkLayout {
  const firsts = nodes.filter((node) => node.level === 1)
  const maxShared = Math.max(1, ...firsts.map((node) => node.shared))
  // Pas de nœud pile en haut ou en bas : décalé d'un demi-intervalle.
  const step = (2 * Math.PI) / Math.max(1, firsts.length)
  const angleOf = new Map<string, number>()
  firsts.forEach((node, index) =>
    angleOf.set(node.mbid, -Math.PI / 2 + step / 2 + index * step)
  )

  const placed = new Map<string, PlacedNetworkNode>()
  const center = nodes.find((node) => node.level === 0)
  if (center) placed.set(center.mbid, { ...center, x: 0, y: 0, r: 9 })

  for (const node of firsts) {
    const angle = angleOf.get(node.mbid)!
    placed.set(node.mbid, {
      ...node,
      x: round(ELLIPSES[1].x * Math.cos(angle)),
      y: round(ELLIPSES[1].y * Math.sin(angle)),
      r: round(3 + 4 * Math.sqrt(node.shared / maxShared)),
    })
  }

  for (const parent of firsts) {
    const children = nodes.filter(
      (node) => node.level === 2 && node.parent === parent.mbid
    )
    const spread = step * CHILD_SPREAD
    children.forEach((node, index) => {
      const angle =
        angleOf.get(parent.mbid)! +
        (index - (children.length - 1) / 2) * (spread / children.length)
      // Un enfant sur deux un peu plus loin : moins mécanique qu'un arc parfait.
      const scale = index % 2 === 0 ? 0.96 : 1.06
      placed.set(node.mbid, {
        ...node,
        x: round(ELLIPSES[2].x * scale * Math.cos(angle)),
        y: round(ELLIPSES[2].y * scale * Math.sin(angle)),
        r: 2.2,
      })
    })
  }

  const edges: NetworkEdge[] = []
  for (const node of placed.values()) {
    const parent = node.parent ? placed.get(node.parent) : undefined
    if (!parent || node.level === 0) continue
    edges.push({ id: node.mbid, level: node.level, d: curve(parent, node) })
  }

  const labels: NetworkLabel[] = firsts.map((node) => {
    const { x, y, r } = placed.get(node.mbid)!
    const cos = Math.cos(angleOf.get(node.mbid)!)
    const gap = r + 6
    if (cos > 0.3) return label(node, x + gap, y + 4, "start")
    if (cos < -0.3) return label(node, x - gap, y + 4, "end")
    return label(node, x, y < 0 ? y - gap : y + gap + 8, "middle")
  })

  return { nodes: [...placed.values()], edges, labels }
}

function label(
  node: NetworkNode,
  x: number,
  y: number,
  anchor: NetworkLabel["anchor"]
): NetworkLabel {
  return { mbid: node.mbid, text: node.name, x: round(x), y: round(y), anchor }
}
