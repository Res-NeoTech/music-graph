import { describe, expect, it } from "vitest"

import { formatArtistCredit, groupArtistCredits } from "@/lib/artist-credit"

const KANYE = "164f0d73-1234-4e2c-8743-d77bf2191051"
const CUDI = "0aa5d2b1-8d5b-4a0e-a3a1-9a1a8e3c5d22"
const DRAKE = "9fff2f8a-21e6-47de-a2b8-7f449929d43f"

describe("groupArtistCredits", () => {
  it("returns an empty map when there are no rows", () => {
    expect(groupArtistCredits([]).size).toBe(0)
  })

  it("groups credits by owner and drops ownerMbid", () => {
    const credits = groupArtistCredits([
      {
        ownerMbid: "rec-1",
        artistMbid: KANYE,
        creditedName: "Kanye West",
        joinPhrase: " feat. ",
      },
      {
        ownerMbid: "rec-2",
        artistMbid: DRAKE,
        creditedName: "Drake",
        joinPhrase: "",
      },
      {
        ownerMbid: "rec-1",
        artistMbid: CUDI,
        creditedName: "Kid Cudi",
        joinPhrase: "",
      },
    ])

    expect(credits.get("rec-1")).toEqual([
      { artistMbid: KANYE, creditedName: "Kanye West", joinPhrase: " feat. " },
      { artistMbid: CUDI, creditedName: "Kid Cudi", joinPhrase: "" },
    ])
    expect(credits.get("rec-2")).toEqual([
      { artistMbid: DRAKE, creditedName: "Drake", joinPhrase: "" },
    ])
  })

  it("keeps the order of the rows inside each group", () => {
    const credits = groupArtistCredits([
      {
        ownerMbid: "r",
        artistMbid: CUDI,
        creditedName: "B",
        joinPhrase: " & ",
      },
      { ownerMbid: "r", artistMbid: KANYE, creditedName: "A", joinPhrase: "" },
    ])

    expect(credits.get("r")?.map((c) => c.creditedName)).toEqual(["B", "A"])
  })
})

describe("formatArtistCredit", () => {
  it("returns an empty string without credits", () => {
    expect(formatArtistCredit([])).toBe("")
  })

  it("joins names with their join phrases, in order", () => {
    expect(
      formatArtistCredit([
        {
          artistMbid: KANYE,
          creditedName: "Kanye West",
          joinPhrase: " feat. ",
        },
        { artistMbid: CUDI, creditedName: "Kid Cudi", joinPhrase: " & " },
        { artistMbid: DRAKE, creditedName: "Drake", joinPhrase: "" },
      ])
    ).toBe("Kanye West feat. Kid Cudi & Drake")
  })

  it("trims a trailing join phrase left by incomplete data", () => {
    expect(
      formatArtistCredit([
        { artistMbid: KANYE, creditedName: "Ye", joinPhrase: " & " },
      ])
    ).toBe("Ye &")
  })
})
