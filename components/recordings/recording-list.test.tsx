import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { RecordingWithCredit } from "@/lib/types"

import { RecordingList } from "./recording-list"

const outro = (
  mbid: string,
  artist: string,
  disambiguation: string | null = null
): RecordingWithCredit => ({
  recording: { mbid, title: "Outro", durationMs: 125_000, disambiguation },
  artistCredit: [
    { artistMbid: `artist-${mbid}`, creditedName: artist, joinPhrase: "" },
  ],
})

afterEach(cleanup)

describe("RecordingList", () => {
  it("distingue deux morceaux de même titre par leur artiste", () => {
    render(
      <RecordingList
        recordings={[outro("r1", "Gucci Mane"), outro("r2", "Big Sean")]}
      />
    )

    const titles = screen.getAllByRole("link", { name: "Outro" })
    expect(titles.map((link) => link.getAttribute("href"))).toEqual([
      "/recordings/r1",
      "/recordings/r2",
    ])
    expect(
      screen.getByRole("link", { name: "Big Sean" }).getAttribute("href")
    ).toBe("/artists/artist-r2")
  })

  it("affiche la précision et la durée", () => {
    render(<RecordingList recordings={[outro("r1", "Vory", "explicit")]} />)

    expect(screen.getByText("(explicit)")).toBeDefined()
    expect(screen.getByText("2:05")).toBeDefined()
  })

  it("affiche un tiret quand la durée est inconnue", () => {
    const item = outro("r1", "T.I.")
    item.recording.durationMs = null
    render(<RecordingList recordings={[item]} />)

    expect(screen.getByText("–")).toBeDefined()
  })
})
