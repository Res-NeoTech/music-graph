import { describe, expect, it } from "vitest"

import {
  containsPattern,
  MAX_QUERY_LENGTH,
  normalizeQuery,
} from "@/lib/search-query"

describe("normalizeQuery", () => {
  it("returns an empty string when there is nothing to search", () => {
    expect(normalizeQuery(undefined)).toBe("")
    expect(normalizeQuery("")).toBe("")
    expect(normalizeQuery("   ")).toBe("")
    expect(normalizeQuery([])).toBe("")
  })

  it("trims and collapses whitespace", () => {
    expect(normalizeQuery("  daft   punk ")).toBe("daft punk")
    expect(normalizeQuery("kanye\twest")).toBe("kanye west")
  })

  it("keeps the first value when the parameter is repeated", () => {
    expect(normalizeQuery(["drake", "future"])).toBe("drake")
  })

  it("cuts queries longer than the form allows", () => {
    expect(normalizeQuery("a".repeat(500))).toHaveLength(MAX_QUERY_LENGTH)
  })
})

describe("containsPattern", () => {
  it("wraps the query in % wildcards", () => {
    expect(containsPattern("kanye")).toBe("%kanye%")
  })

  it("escapes LIKE wildcards typed by the user", () => {
    expect(containsPattern("100%")).toBe("%100\\%%")
    expect(containsPattern("a_b")).toBe("%a\\_b%")
  })

  it("escapes backslashes before the wildcards", () => {
    expect(containsPattern("a\\b")).toBe("%a\\\\b%")
  })

  it("leaves other special characters as they are", () => {
    expect(containsPattern("¥$")).toBe("%¥$%")
    expect(containsPattern("AC/DC")).toBe("%AC/DC%")
  })
})
