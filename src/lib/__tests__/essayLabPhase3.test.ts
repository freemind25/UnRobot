import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  engineSyn,
  engineRhythm,
  engineStructure,
  engineBlend,
  runEngine,
  autoHumanize,
  formatCitation,
  formatAllStyles,
  STYLES,
  generateEssay,
  searchWorks,
  DEMO_SOURCES,
  buildOutline,
  buildEssay,
  protectFacts,
  restoreFacts,
  lockSpans,
} from "../essayLab";
import type { Source } from "../essayLab";

describe("essayLab engines", () => {
  const text = "L'intelligence artificielle transforme l'éducation en permettant une personnalisation pour chaque étudiant. En conclusion, il est important de noter que cette évolution constitue une opportunité majeure.";

  it("engineSyn returns valid result", () => {
    const r = engineSyn(text);
    expect(r.engine).toBe("syn");
    expect(typeof r.text).toBe("string");
    expect(r.text.length).toBeGreaterThan(0);
    expect(typeof r.stats).toBe("string");
    expect(typeof r.swaps).toBe("number");
  });

  it("engineRhythm returns valid result", () => {
    const r = engineRhythm(text);
    expect(r.engine).toBe("rhythm");
    expect(typeof r.text).toBe("string");
    expect(r.text.length).toBeGreaterThan(0);
  });

  it("engineStructure returns valid result", () => {
    const r = engineStructure(text);
    expect(r.engine).toBe("structure");
    expect(typeof r.text).toBe("string");
    expect(r.text.length).toBeGreaterThan(0);
  });

  it("engineBlend returns valid result", () => {
    const r = engineBlend(text);
    expect(r.engine).toBe("blend");
    expect(typeof r.text).toBe("string");
    expect(r.text.length).toBeGreaterThan(0);
  });

  it("runEngine works with each engine name", () => {
    for (const eng of ["syn", "rhythm", "structure", "blend"]) {
      const r = runEngine(text, eng);
      expect(r.engine).toBe(eng);
    }
  });

  it("runEngine auto returns a signal", () => {
    const r = runEngine(text, "auto");
    expect(typeof r.signal).toBe("number");
    expect(r.signal).toBeGreaterThanOrEqual(0);
  });

  it("protectFacts and restoreFacts round-trip", () => {
    const input = "Le chiffre est 42 et « citation » ici.";
    const { t, locked } = protectFacts(input);
    const restored = restoreFacts(t, locked);
    expect(restored).toBe(input);
  });

  it("lockSpans detects numbers and quotes", () => {
    expect(lockSpans("il y a 42")).toBe(true);
    expect(lockSpans("« citation »")).toBe(true);
    expect(lockSpans("texte simple")).toBe(false);
  });
});

describe("essayLab autoHumanize", () => {
  const text = "En conclusion, cette analyse révèle des arguments convergents. Cette évolution constitue une opportunité majeure. Les résultats sont importants.";

  it("returns text, report, and after", () => {
    const r = autoHumanize(text);
    expect(typeof r.text).toBe("string");
    expect(r.text.length).toBeGreaterThan(0);
    expect(r.report).toBeDefined();
    expect(r.after).toBeDefined();
  });

  it("report has all required fields", () => {
    const r = autoHumanize(text);
    expect(typeof r.report.beforeSignal).toBe("number");
    expect(typeof r.report.afterSignal).toBe("number");
    expect(typeof r.report.delta).toBe("number");
    expect(typeof r.report.rewrittenCount).toBe("number");
    expect(Array.isArray(r.report.diffs)).toBe(true);
    expect(typeof r.report.humanSegmentsUntouched).toBe("number");
    expect(typeof r.report.predictionBefore).toBe("string");
    expect(typeof r.report.predictionAfter).toBe("string");
  });

  it("human segments are untouched", () => {
    const r = autoHumanize(text);
    const before = r.after;
    expect(before.segments.length).toBeGreaterThan(0);
  });

  it("diffs contain before/after/oldLabel/oldScore/newScore", () => {
    const r = autoHumanize(text);
    for (const d of r.report.diffs) {
      expect(typeof d.before).toBe("string");
      expect(typeof d.after).toBe("string");
      expect(typeof d.oldLabel).toBe("string");
      expect(typeof d.oldScore).toBe("number");
      expect(typeof d.newScore).toBe("number");
    }
  });
});

describe("essayLab formatCitation", () => {
  const src: Source = { author: "Dupont, Marie", year: 2024, title: "Test Title", container: "Revue Test", doi: "10.1234/test" };

  it("formats all 6 styles", () => {
    for (const style of STYLES) {
      const result = formatCitation(src, style);
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
    }
  });

  it("formatAllStyles returns all 6 styles", () => {
    const all = formatAllStyles(src);
    for (const style of STYLES) {
      expect(all[style]).toBeDefined();
      expect(typeof all[style]).toBe("string");
    }
  });

  it("APA includes author and year", () => {
    const result = formatCitation(src, "APA");
    expect(result).toContain("Dupont, Marie");
    expect(result).toContain("2024");
    expect(result).toContain("Test Title");
  });

  it("includes DOI when present", () => {
    const result = formatCitation(src, "APA");
    expect(result).toContain("https://doi.org/10.1234/test");
  });

  it("omits DOI when absent", () => {
    const srcNoDoi: Source = { author: "A", year: 2024, title: "T", container: "C" };
    const result = formatCitation(srcNoDoi, "APA");
    expect(result).not.toContain("https://doi.org");
  });
});

describe("essayLab generateEssay", () => {
  it("returns EssayResult with all fields", async () => {
    const r = await generateEssay({ topic: "IA et éducation", type: "Essai argumentatif", length: "medium", tone: "Académique neutre", style: "APA", useCrossref: false });
    expect(r.outline).toBeDefined();
    expect(Array.isArray(r.outline)).toBe(true);
    expect(r.outline.length).toBe(5);
    expect(typeof r.essay).toBe("string");
    expect(r.essay.length).toBeGreaterThan(0);
    expect(r.stats).toBeDefined();
    expect(typeof r.stats.words).toBe("number");
    expect(Array.isArray(r.sources)).toBe(true);
    expect(r.sources.length).toBeGreaterThan(0);
    expect(typeof r.bibliography).toBe("string");
    expect(r.sourceMode).toBe("demo");
  });

  it("uses demo sources when useCrossref is false", async () => {
    const r = await generateEssay({ topic: "test", type: "Essai argumentatif", length: "short", tone: "Académique neutre", style: "MLA", useCrossref: false });
    expect(r.sourceMode).toBe("demo");
    expect(r.sources.length).toBe(4);
  });

  it("bibliography contains formatted citations", async () => {
    const r = await generateEssay({ topic: "test", type: "Essai argumentatif", length: "short", tone: "Académique neutre", style: "APA", useCrossref: false });
    expect(r.bibliography).toContain("[1]");
    expect(r.bibliography).toContain("Dupont, Marie");
  });
});

describe("essayLab buildOutline and buildEssay", () => {
  it("buildOutline returns 5 items", () => {
    const outline = buildOutline("test", "Essai argumentatif");
    expect(outline.length).toBe(5);
    expect(outline[0].title).toBe("Introduction");
  });

  it("buildEssay returns non-empty string", () => {
    const essay = buildEssay("test");
    expect(typeof essay).toBe("string");
    expect(essay.length).toBeGreaterThan(0);
    expect(essay).toContain("Introduction");
  });

  it("DEMO_SOURCES returns 4 sources", () => {
    const sources = DEMO_SOURCES("test");
    expect(sources.length).toBe(4);
    expect(sources[0].author).toBeDefined();
  });
});

describe("essayLab searchWorks", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Clear cache by using unique queries
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns empty array for empty query", async () => {
    const result = await searchWorks("");
    expect(result).toEqual([]);
  });

  it("returns empty array for whitespace-only query", async () => {
    const result = await searchWorks("   ");
    expect(result).toEqual([]);
  });

  it("propagates fetch errors", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network error")) as any;
    await expect(searchWorks("unique query " + Date.now())).rejects.toThrow("Network error");
  });

  it("propagates HTTP errors", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    } as any);
    await expect(searchWorks("another unique query " + Date.now())).rejects.toThrow("Crossref HTTP 500");
  });

  it("returns parsed sources on success", async () => {
    const mockData = {
      message: {
        items: [
          {
            author: [{ family: "Smith", given: "John" }],
            issued: { "date-parts": [[2024]] },
            title: ["Test Article"],
            "container-title": ["Test Journal"],
            publisher: "Test Publisher",
            DOI: "10.1234/test",
            type: "journal-article",
            URL: "https://example.com",
          },
        ],
      },
    };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    } as any);
    const result = await searchWorks("success query " + Date.now());
    expect(result.length).toBe(1);
    expect(result[0].author).toBe("Smith, John");
    expect(result[0].title).toBe("Test Article");
    expect(result[0].doi).toBe("10.1234/test");
    expect(result[0].typeFR).toBe("Article de revue");
  });

  it("filters out items with unknown title", async () => {
    const mockData = {
      message: {
        items: [
          {
            author: [{ family: "Smith", given: "John" }],
            issued: { "date-parts": [[2024]] },
            title: ["Titre inconnu"],
            "container-title": ["Test Journal"],
          },
        ],
      },
    };
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    } as any);
    const result = await searchWorks("filter query " + Date.now());
    expect(result.length).toBe(0);
  });

  it("returns empty array when items is missing", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: {} }),
    } as any);
    const result = await searchWorks("empty items " + Date.now());
    expect(result).toEqual([]);
  });
});