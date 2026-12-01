import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { Appearance, Credit, Recording } from "@/lib/types"

import { Appearances } from "./appearances"
import { CreditList, groupCredits } from "./credit-list"
import { RecordingFacts } from "./recording-facts"
import { RecordingHeader } from "./recording-header"

// Forme que renvoie le DAL (lib/data/recordings.ts).
const POWER: Recording = {
  mbid: "a0b1c2d3-0000-4000-8000-000000000001",
  title: "Power",
  durationMs: 292093,
  disambiguation: null,
}

const credit = (
  artistName: string,
  roleCode: string,
  roleLabel: string,
  category: Credit["category"],
  detail: string | null = null
): Credit => ({
  artistMbid: `artist-${artistName}`,
  artistName,
  roleCode,
  roleLabel,
  category,
  detail,
})

// volontairement dans le désordre des catégories : le composant doit trier
const CREDITS: Credit[] = [
  credit("Kanye West", "writer", "Writing", "writing"),
  credit("Symbolyc One", "producer", "Production", "production"),
  credit("Kanye West", "producer", "Production", "production"),
  credit("Dwele", "vocal", "Vocals", "performance", "additional vocals"),
]

const APPEARANCES: Appearance[] = [
  {
    release: {
      mbid: "cd474271-bd7a-4d53-ba9e-e9d5bd7958cb",
      releaseGroupMbid: "5d6e21e1-deb5-428e-bb42-c2a567f3619b",
      title: "My Beautiful Dark Twisted Fantasy",
      type: "album",
      releaseDate: "2010-11-22",
      hasCoverArt: false,
    },
    discNumber: 1,
    position: 3,
  },
]

afterEach(cleanup)

describe("RecordingHeader", () => {
  it("affiche titre, crédit d'artiste et durée", () => {
    render(
      <RecordingHeader
        recording={POWER}
        artists={[
          {
            artistMbid: "kanye",
            creditedName: "Kanye West",
            joinPhrase: "",
          },
        ]}
      />
    )

    expect(
      screen.getByRole("heading", { level: 1, name: "Power" })
    ).toBeDefined()
    expect(
      screen.getByRole("link", { name: "Kanye West" }).getAttribute("href")
    ).toBe("/artists/kanye")
    expect(screen.getByText("4:52")).toBeDefined()
  })
})

describe("RecordingFacts", () => {
  it("compte les contributeurs une seule fois chacun", () => {
    render(
      <RecordingFacts
        recording={POWER}
        credits={CREDITS}
        appearances={APPEARANCES}
      />
    )

    const value = (label: string) =>
      screen.getByText(label).nextElementSibling?.textContent
    expect(value("Contributors")).toBe("3") // Kanye a deux rôles
    expect(value("Releases")).toBe("1")
    expect(value("Length")).toBe("4:52")
  })
})

describe("CreditList", () => {
  it("regroupe par catégorie (ordre fixe) puis par rôle", () => {
    expect(
      groupCredits(CREDITS).map(([category, roles]) => [
        category,
        roles.map((r) => [r.label, r.credits.map((c) => c.artistName)]),
      ])
    ).toEqual([
      ["performance", [["Vocals", ["Dwele"]]]],
      ["production", [["Production", ["Symbolyc One", "Kanye West"]]]],
      ["writing", [["Writing", ["Kanye West"]]]],
    ])
  })

  it("affiche les artistes liés par MBID et la précision", () => {
    render(<CreditList credits={CREDITS} />)

    const performance = screen.getByRole("region", { name: "Performance" })
    expect(
      within(performance)
        .getByRole("link", { name: "Dwele" })
        .getAttribute("href")
    ).toBe("/artists/artist-Dwele")
    expect(within(performance).getByText(/additional vocals/)).toBeDefined()
    expect(screen.queryByRole("region", { name: "Engineering" })).toBeNull()
  })

  it("indique un morceau sans crédits", () => {
    render(<CreditList credits={[]} />)
    expect(screen.getByText(/No credits/)).toBeDefined()
  })
})

describe("Appearances", () => {
  it("lie chaque release et affiche la place du morceau", () => {
    render(<Appearances appearances={APPEARANCES} />)

    expect(
      screen
        .getByRole("link", { name: "My Beautiful Dark Twisted Fantasy" })
        .getAttribute("href")
    ).toBe("/releases/cd474271-bd7a-4d53-ba9e-e9d5bd7958cb")
    // un seul disque : pas de « Disc 1 »
    expect(screen.getByText("Track 3")).toBeDefined()
  })

  it("indique un morceau sans release importée", () => {
    render(<Appearances appearances={[]} />)
    expect(screen.getByText(/not on any imported release/)).toBeDefined()
  })
})
