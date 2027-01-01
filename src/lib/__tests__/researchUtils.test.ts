import { describe, it, expect } from "vitest";
import {
  overlapScore,
  olsRegression,
  extractWikiLinks,
  detectBrokenWikiLinks,
  extractCitationKeys,
  extractRefKeys,
  orphanCitations,
  uncitedRefs,
  toBibtex,
  parseBibtex,
  countWords,
  countChars,
} from "@/lib/researchUtils";

describe("overlapScore", () => {
  it("returns 0 for empty query tokens", () => {
    expect(overlapScore("hello world", "a b")).toBe(0);
  });
  it("returns 100 when all query tokens present", () => {
    expect(overlapScore("urban trees reduce heat", "urban trees heat exposure")).toBe(75);
  });
  it("returns 0 when no overlap", () => {
    expect(overlapScore("foo bar baz qux", "aaaa bbbb cccc dddd")).toBe(0);
  });
});

describe("olsRegression", () => {
  it("fits a perfect line", () => {
    const X = [[1, 1], [1, 2], [1, 3], [1, 4]];
    const y = [2, 4, 6, 8];
    const r = olsRegression(X, y);
    expect(r).not.toBeNull();
    expect(r!.beta[0]).toBeCloseTo(0, 5);
    expect(r!.beta[1]).toBeCloseTo(2, 5);
    expect(r!.r2).toBeCloseTo(1, 5);
    expect(r!.n).toBe(4);
  });
  it("returns null for singular matrix", () => {
    const X = [[1, 1], [1, 1], [1, 1]];
    const y = [1, 2, 3];
    expect(olsRegression(X, y)).toBeNull();
  });
  it("handles constant y", () => {
    const X = [[1, 1], [1, 2], [1, 3]];
    const y = [5, 5, 5];
    const r = olsRegression(X, y);
    expect(r).not.toBeNull();
    expect(r!.r2).toBeCloseTo(1, 5);
  });
});

describe("extractWikiLinks", () => {
  it("extracts wiki links", () => {
    expect(extractWikiLinks("See [[Intro]] and [[Methods]]")).toEqual(["Intro", "Methods"]);
  });
  it("returns empty for none", () => {
    expect(extractWikiLinks("no links here")).toEqual([]);
  });
  it("trims whitespace", () => {
    expect(extractWikiLinks("[[  spaced  ]]")).toEqual(["spaced"]);
  });
});

describe("detectBrokenWikiLinks", () => {
  it("flags links without heading", () => {
    const text = "## Intro\n\nSee [[Methods]] and [[Intro]]";
    expect(detectBrokenWikiLinks(text)).toEqual(["Methods"]);
  });
  it("returns empty when all have headings", () => {
    const text = "## Intro\n## Methods\n\n[[Intro]] [[Methods]]";
    expect(detectBrokenWikiLinks(text)).toEqual([]);
  });
  it("handles h1", () => {
    const text = "# Title\n\n[[Title]] [[Missing]]";
    expect(detectBrokenWikiLinks(text)).toEqual(["Missing"]);
  });
});

describe("extractCitationKeys", () => {
  it("extracts [@key]", () => {
    expect(extractCitationKeys("Text [@smith2020] more")).toEqual(["smith2020"]);
  });
  it("extracts multiple comma-separated", () => {
    expect(extractCitationKeys("[@a, @b]")).toEqual(["a", "b"]);
  });
  it("extracts [key] without @", () => {
    expect(extractCitationKeys("See [doe2021]")).toEqual(["doe2021"]);
  });
});

describe("extractRefKeys", () => {
  it("extracts bibtex keys", () => {
    expect(extractRefKeys("@article{smith2020,\n  title={x}\n}\n@book{doe2021,\n}")).toEqual(["smith2020", "doe2021"]);
  });
  it("returns empty for none", () => {
    expect(extractRefKeys("no refs")).toEqual([]);
  });
});

describe("orphanCitations", () => {
  it("finds cited but not in refs", () => {
    expect(orphanCitations(["a", "b", "c"], ["a", "b"])).toEqual(["c"]);
  });
  it("returns empty when all present", () => {
    expect(orphanCitations(["a"], ["a", "b"])).toEqual([]);
  });
});

describe("uncitedRefs", () => {
  it("finds refs not cited", () => {
    expect(uncitedRefs(["a"], ["a", "b", "c"])).toEqual(["b", "c"]);
  });
});

describe("toBibtex / parseBibtex", () => {
  it("round-trips", () => {
    const w = { title: "T", author: "Smith J", year: 2020, doi: "10.1/x", venue: "J" };
    const bib = toBibtex(w);
    const parsed = parseBibtex(bib);
    expect(parsed).not.toBeNull();
    expect(parsed!.title).toBe("T");
    expect(parsed!.author).toBe("Smith J");
    expect(parsed!.year).toBe(2020);
    expect(parsed!.doi).toBe("10.1/x");
  });
  it("parseBibtex returns null for invalid", () => {
    expect(parseBibtex("not bibtex")).toBeNull();
  });
});

describe("countWords / countChars", () => {
  it("counts words", () => {
    expect(countWords("  hello  world  ")).toBe(2);
    expect(countWords("")).toBe(0);
  });
  it("counts chars", () => {
    expect(countChars("abc")).toBe(3);
  });
});
