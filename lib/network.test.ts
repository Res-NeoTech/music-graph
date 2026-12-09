import { describe, expect, it } from "vitest"

import {
  layoutNetwork,
  type Neighbour,
  type Neighbourhood,
  type NetworkNode,
  pickNeighbourhood,
} from "./network"

const neighbour = (mbid: string, shared: number): Neighbour => ({
  mbid,
  name: mbid,
  shared,
})

const hood = (
  first: [string, number, Neighbour[]][],
  total = first.length
): Neighbourhood => ({
  center: { mbid: "c", name: "Center" },
  total,
  first: first.map(([mbid, shared, next]) => ({
    ...neighbour(mbid, shared),
    next,
  })),
})

describe("pickNeighbourhood", () => {
  it("keeps the centre and every first-level neighbour", () => {
    const nodes = pickNeighbourhood(
      hood([
        ["a", 5, []],
        ["b", 2, []],
      ]),
      3
    )
    expect(nodes.map((node) => [node.mbid, node.level, node.parent])).toEqual([
      ["c", 0, null],
      ["a", 1, "c"],
      ["b", 1, "c"],
    ])
  })

  it("draws a shared second-level artist once, under the parent it shares most with", () => {
    const nodes = pickNeighbourhood(
      hood([
        ["a", 5, [neighbour("x", 2), neighbour("y", 1)]],
        ["b", 3, [neighbour("x", 9)]],
      ]),
      3
    )
    const second = nodes.filter((node) => node.level === 2)
    expect(second.map((node) => [node.mbid, node.parent])).toEqual([
      ["y", "a"],
      ["x", "b"],
    ])
  })

  it("keeps the first parent on a tie", () => {
    const nodes = pickNeighbourhood(
      hood([
        ["a", 5, [neighbour("x", 4)]],
        ["b", 3, [neighbour("x", 4)]],
      ]),
      3
    )
    expect(nodes.find((node) => node.mbid === "x")?.parent).toBe("a")
  })

  it("caps the children of each parent", () => {
    const nodes = pickNeighbourhood(
      hood([
        ["a", 5, [neighbour("x", 3), neighbour("y", 2), neighbour("z", 1)]],
      ]),
      2
    )
    expect(nodes.filter((node) => node.level === 2).map((n) => n.mbid)).toEqual(
      ["x", "y"]
    )
  })
})

describe("layoutNetwork", () => {
  const nodes: NetworkNode[] = pickNeighbourhood(
    hood([
      ["a", 8, [neighbour("x", 1), neighbour("y", 1)]],
      ["b", 2, []],
      ["c2", 1, []],
      ["d", 4, [neighbour("z", 1)]],
    ]),
    3
  )
  const layout = layoutNetwork(nodes)
  const byId = new Map(layout.nodes.map((node) => [node.mbid, node]))

  it("puts the centre at the origin and every node on the drawing", () => {
    expect(byId.get("c")).toMatchObject({ x: 0, y: 0 })
    expect(layout.nodes).toHaveLength(nodes.length)
    for (const node of layout.nodes) {
      expect(Math.abs(node.x)).toBeLessThanOrEqual(360)
      expect(Math.abs(node.y)).toBeLessThanOrEqual(190)
    }
  })

  it("places second-level nodes further out than their parent", () => {
    const distance = (mbid: string) =>
      Math.hypot(byId.get(mbid)!.x, byId.get(mbid)!.y)
    expect(distance("x")).toBeGreaterThan(distance("a"))
    expect(distance("z")).toBeGreaterThan(distance("d"))
  })

  it("sizes first-level dots by shared recordings", () => {
    expect(byId.get("a")!.r).toBeGreaterThan(byId.get("b")!.r)
  })

  it("draws one edge per node except the centre", () => {
    expect(layout.edges).toHaveLength(nodes.length - 1)
    expect(layout.edges.every((edge) => edge.d.startsWith("M"))).toBe(true)
  })

  it("labels only the first level, outside the dot", () => {
    expect(layout.labels.map((label) => label.mbid)).toEqual([
      "a",
      "b",
      "c2",
      "d",
    ])
    for (const label of layout.labels) {
      const node = byId.get(label.mbid)!
      if (label.anchor === "start") expect(label.x).toBeGreaterThan(node.x)
      if (label.anchor === "end") expect(label.x).toBeLessThan(node.x)
    }
  })
})
