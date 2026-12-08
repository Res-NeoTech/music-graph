import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { ReleaseWithCredit } from "@/lib/types"

import { ArtistReleases } from "./artist-releases"

const release = (mbid: string, title: string): ReleaseWithCredit => ({
  release: {
    mbid,
    releaseGroupMbid: `group-${mbid}`,
    title,
    type: "album",
    releaseDate: "2010-11-22",
    hasCoverArt: false,
  },
  artistCredit: [
    { artistMbid: "kanye", creditedName: "Kanye West", joinPhrase: "" },
  ],
})

afterEach(cleanup)

describe("ArtistReleases", () => {
  it("affiche le nombre de releases et une carte par release, titre en h3", () => {
    render(
      <ArtistReleases
        releases={[
          release("r1", "The College Dropout"),
          release("r2", "Late Registration"),
        ]}
      />
    )

    const heading = screen.getByRole("heading", { level: 2 })
    expect(heading.textContent).toBe("Releases2")
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    ).toEqual(["The College Dropout", "Late Registration"])
    expect(
      screen
        .getByRole("link", { name: /Late Registration/ })
        .getAttribute("href")
    ).toBe("/releases/r2")
  })

  it("indique un artiste sans release", () => {
    render(<ArtistReleases releases={[]} />)

    expect(screen.getByText("No releases")).toBeDefined()
    expect(screen.queryByRole("listitem")).toBeNull()
  })
})
