import { describe, expect, it } from "vitest"

import {
  type AtlasNode,
  bestShortestPath,
  type Candidate,
  type Collaboration,
  layoutAtlas,
  pickRecording,
  pickRing,
  RING_RADII,
  type SharedRecording,
  songsInWords,
  toCandidates,
} from "./atlas"

const artist = (mbid: string, performed = 0) => ({
  mbid,
  name: mbid,
  performed,
})
const song = (mbid: string, bothPerform = false): SharedRecording => ({
  mbid,
  title: mbid,
  bothPerform,
})
const link = (
  from: string,
  to: string,
  recordings: SharedRecording[],
  performed = 0
): Collaboration => ({ from, to: artist(to, performed), recordings })
const candidate = (
  mbid: string,
  performed: number,
  parents: string[] = ["c"]
): Candidate => ({
  ...artist(mbid, performed),
  parents: parents.map((p) => ({ mbid: p, shared: 1 })),
})

describe("toCandidates", () => {
  it("garde les artistes de l'anneau et regroupe leurs voisins", () => {
    const songs = new Map([
      ["x", 2],
      ["y", 1],
    ])
    const candidates = toCandidates(
      [
        link("a", "x", [song("r1"), song("r2")]),
        link("b", "x", [song("r3")]),
        link("a", "y", [song("r4")]),
      ],
      2,
      (mbid) => songs.get(mbid)
    )

    expect(candidates).toEqual([
      {
        ...artist("x"),
        parents: [
          { mbid: "a", shared: 2 },
          { mbid: "b", shared: 1 },
        ],
      },
    ])
  })
})

describe("pickRing", () => {
  const candidates = [
    candidate("a", 50),
    candidate("b", 40),
    candidate("c", 30),
    candidate("d", 1),
    candidate("e", 2),
    candidate("f", 3),
  ]

  it("respecte le quota et prend d'abord les artistes les plus présents", () => {
    const ring = pickRing(candidates, 3, 1)
    expect(ring).toHaveLength(3)
    // 60 % de 3 → 2 par présence, puis 1 par MBID
    expect(ring.map((n) => n.mbid)).toEqual(["a", "b", "c"])
    expect(ring.every((n) => n.ring === 1)).toBe(true)
  })

  it("donne le même résultat à chaque appel (pas de hasard)", () => {
    expect(pickRing(candidates, 4, 1)).toEqual(pickRing(candidates, 4, 1))
  })

  it("garde toujours un artiste imposé, avec son parent imposé", () => {
    const ring = pickRing(
      [candidate("big", 99, ["p1"]), candidate("path", 0, ["p1", "p2"])],
      1,
      2,
      new Map([["path", "p2"]])
    )
    expect(ring).toEqual([{ ...artist("path", 0), ring: 2, parent: "p2" }])
  })

  it("répartit les enfants entre les parents possibles", () => {
    const ring = pickRing(
      [
        candidate("x", 3, ["p1", "p2"]),
        candidate("y", 2, ["p1", "p2"]),
        candidate("z", 1, ["p1", "p2"]),
      ],
      3,
      2
    )
    const parents = ring.map((n) => n.parent)
    expect(parents.filter((p) => p === "p1")).toHaveLength(2)
    expect(parents.filter((p) => p === "p2")).toHaveLength(1)
  })
})

describe("pickRecording", () => {
  it("préfère un morceau choisi, puis un morceau où les deux chantent, puis le titre", () => {
    const recordings = [song("b"), song("c", true), song("a")]
    expect(pickRecording(recordings, ["a"]).mbid).toBe("a")
    expect(pickRecording(recordings).mbid).toBe("c")
    expect(pickRecording([song("b"), song("a")]).mbid).toBe("a")
  })
})

describe("bestShortestPath", () => {
  const center = { mbid: "c", name: "Center" }
  const target = { mbid: "t", name: "Target" }

  it("compte les chemins et préfère les liens où les deux artistes chantent", () => {
    const links = [
      link("t", "a", [song("ta", true)], 10),
      link("t", "b", [song("tb")], 50),
      link("a", "c", [song("ac")]),
      link("b", "c", [song("bc")]),
    ]
    const path = bestShortestPath(links, target, center)

    expect(path?.count).toBe(2)
    expect(path?.steps.map((s) => s.artist.mbid)).toEqual(["c", "a", "t"])
    expect(path?.steps.map((s) => s.recording?.mbid ?? null)).toEqual([
      null,
      "ac",
      "ta",
    ])
  })

  it("à égalité, préfère les intermédiaires les plus présents", () => {
    const links = [
      link("t", "a", [song("ta")], 10),
      link("t", "b", [song("tb")], 50),
      link("a", "c", [song("ac")]),
      link("b", "c", [song("bc")]),
    ]
    expect(
      bestShortestPath(links, target, center)?.steps.map((s) => s.artist.mbid)
    ).toEqual(["c", "b", "t"])
  })

  it("compte les chemins qui se rejoignent sans les compter deux fois", () => {
    // t → (a | b) → m → c : 2 chemins ; m → (x | y) → c en ferait 4
    const links = [
      link("t", "a", [song("1")]),
      link("t", "b", [song("2")]),
      link("a", "m", [song("3")]),
      link("b", "m", [song("4")]),
      link("m", "x", [song("5")]),
      link("m", "y", [song("6")]),
      link("x", "c", [song("7")]),
      link("y", "c", [song("8")]),
    ]
    expect(bestShortestPath(links, target, center)?.count).toBe(4)
  })

  it("renvoie null sans chemin", () => {
    expect(bestShortestPath([], target, center)).toBeNull()
    expect(bestShortestPath([], center, center)).toBeNull()
  })
})

describe("songsInWords", () => {
  it("écrit le nombre de morceaux en toutes lettres", () => {
    expect(songsInWords(1)).toBe("one song")
    expect(songsInWords(3)).toBe("three songs")
    expect(songsInWords(12)).toBe("12 songs")
  })
})

describe("layoutAtlas", () => {
  // centre c ; anneau 1 : a, b, d ; anneau 2 : e (sous a), t (sous b)
  const nodes: AtlasNode[] = [
    { ...artist("c"), ring: 0, parent: null },
    { ...artist("a", 9), ring: 1, parent: "c" },
    { ...artist("b", 5), ring: 1, parent: "c" },
    { ...artist("d", 1), ring: 1, parent: "c" },
    { ...artist("e", 3), ring: 2, parent: "a" },
    { ...artist("t", 2), ring: 2, parent: "b" },
  ]
  const path = {
    count: 1,
    steps: [
      { artist: { mbid: "c", name: "c" }, recording: null },
      { artist: { mbid: "b", name: "b" }, recording: song("Song one") },
      { artist: { mbid: "t", name: "t" }, recording: song("Song two") },
    ],
  }

  it("place chaque artiste sur le cercle de son anneau", () => {
    const layout = layoutAtlas(nodes, path)
    expect(layout.nodes).toHaveLength(nodes.length)
    for (const node of layout.nodes) {
      expect(Math.hypot(node.x, node.y)).toBeCloseTo(RING_RADII[node.ring], 0)
    }
  })

  it("tourne l'atlas pour mettre la cible en haut à droite", () => {
    const target = layoutAtlas(nodes, path).nodes.find((n) => n.mbid === "t")!
    expect(target.x).toBeGreaterThan(0)
    expect(target.y).toBeLessThan(0)
    expect(Math.atan2(target.y, target.x)).toBeCloseTo(-0.7, 1)
  })

  it("trace le chemin depuis le centre et écrit ses morceaux", () => {
    const layout = layoutAtlas(nodes, path)
    expect(layout.path).toMatch(/^M0 0L/)
    expect(layout.songs.map((s) => s.text)).toEqual(["SONG ONE", "SONG TWO"])
    expect(layout.nodes.filter((n) => n.step >= 0).map((n) => n.mbid)).toEqual([
      "c",
      "b",
      "t",
    ])
  })

  it("n'écrit pas deux noms l'un sur l'autre", () => {
    const { labels } = layoutAtlas(nodes, path)
    for (const a of labels) {
      for (const b of labels) {
        if (a === b) continue
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
        expect(apart).toBe(true)
      }
    }
  })

  it("renvoie un atlas vide sans centre", () => {
    expect(layoutAtlas([], null).nodes).toEqual([])
  })
})
