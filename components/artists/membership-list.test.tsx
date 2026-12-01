import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { Artist, Membership } from "@/lib/types"

import { MembershipList } from "./membership-list"

const artist = (mbid: string, name: string): Artist => ({
  mbid,
  name,
  sortingName: name,
  type: "person",
  country: null,
  startDate: null,
  finishDate: null,
  disambiguation: null,
  image: null,
})

const MEMBERS: Membership[] = [
  {
    artist: artist("john", "John Lennon"),
    startDate: "1960",
    finishDate: "1969-09-20",
    detail: "lead vocals, guitar",
  },
  {
    artist: artist("pete", "Pete Best"),
    startDate: "1960-08",
    finishDate: "1962-08-16",
    detail: null,
  },
  {
    artist: artist("unknown", "Someone"),
    startDate: null,
    finishDate: null,
    detail: null,
  },
]

afterEach(cleanup)

describe("MembershipList", () => {
  it("lie chaque artiste par MBID, avec ses années et sa précision", () => {
    render(<MembershipList title="Members" memberships={MEMBERS} />)

    expect(
      screen.getByRole("heading", { level: 2, name: "Members" })
    ).toBeDefined()
    expect(
      screen.getByRole("link", { name: "John Lennon" }).getAttribute("href")
    ).toBe("/artists/john")
    expect(screen.getByText("1960 – 1969")).toBeDefined()
    expect(screen.getByText("lead vocals, guitar")).toBeDefined()
    // dates inconnues : la ligne s'affiche quand même, sans années
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
  })

  it("affiche le texte vide s'il est fourni", () => {
    render(
      <MembershipList
        title="Members"
        memberships={[]}
        emptyText="No members listed."
      />
    )
    expect(screen.getByText("No members listed.")).toBeDefined()
  })

  it("n'affiche rien sans membres ni texte vide", () => {
    const { container } = render(
      <MembershipList title="Member of" memberships={[]} />
    )
    expect(container.innerHTML).toBe("")
  })
})
