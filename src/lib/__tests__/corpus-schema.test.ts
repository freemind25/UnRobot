import { describe, it, expect } from "vitest";
import {
  type CorpusEntry,
  type CorpusManifest,
  CORPUS_DEFINITIONS,
  validateEntry,
  computeChecksum,
  computeManifest,
} from "../observatory/corpusSchema";

// ---------------------------------------------------------------------------
// Test data factory
// ---------------------------------------------------------------------------

function makeEntry(overrides: Partial<CorpusEntry> = {}): CorpusEntry {
  return {
    id: "test-001",
    corpusId: "S-001",
    source: "human",
    domain: "academic",
    language: "fr",
    text: "Ceci est un texte de test pour valider le schéma du corpus.",
    metadata: {
      wordCount: 13,
      sentenceCount: 1,
      charCount: 64,
      collectedAt: "2026-01-15T10:30:00.000Z",
      collectedBy: "test-suite",
      qualityFlag: "synthetic",
    },
    ...overrides,
  } as CorpusEntry;
}

function makeEntries(count: number, overrides: Partial<CorpusEntry> = {}): CorpusEntry[] {
  return Array.from({ length: count }, (_, i) =>
    makeEntry({
      id: `test-${String(i + 1).padStart(3, "0")}`,
      metadata: {
        wordCount: 50 + i * 10,
        sentenceCount: 3 + i,
        charCount: 300 + i * 60,
        collectedAt: "2026-01-15T10:30:00.000Z",
        collectedBy: "test-suite",
        qualityFlag: "synthetic",
      },
      ...overrides,
    }),
  );
}

// ===========================================================================
// validateEntry
// ===========================================================================

describe("validateEntry", () => {
  it("returns no errors for a valid entry", () => {
    const entry = makeEntry();
    expect(validateEntry(entry)).toEqual([]);
  });

  it("returns error for null input", () => {
    const errors = validateEntry(null);
    expect(errors).toEqual(["Entry must be a non-null object"]);
  });

  it("returns error for array input", () => {
    const errors = validateEntry([]);
    expect(errors).toEqual(["Entry must be a non-null object"]);
  });

  it("catches missing id", () => {
    const entry = makeEntry();
    // @ts-expect-error — intentionally removing id
    delete entry.id;
    const errors = validateEntry(entry);
    expect(errors).toContain("id must be a non-empty string");
  });

  it("catches empty id", () => {
    const entry = makeEntry({ id: "  " });
    const errors = validateEntry(entry);
    expect(errors).toContain("id must be a non-empty string");
  });

  it("catches invalid corpusId", () => {
    const entry = makeEntry({ corpusId: "" });
    const errors = validateEntry(entry);
    expect(errors).toContain("corpusId must be a non-empty string");
  });

  it("catches invalid source", () => {
    const entry = makeEntry({ source: "robot" as CorpusEntry["source"] });
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("source"))).toBe(true);
  });

  it("catches invalid domain", () => {
    const entry = makeEntry({ domain: "fictional" as CorpusEntry["domain"] });
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("domain"))).toBe(true);
  });

  it("catches invalid language", () => {
    const entry = makeEntry({ language: "de" as CorpusEntry["language"] });
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("language"))).toBe(true);
  });

  it("catches invalid llmModel", () => {
    const entry = makeEntry({ llmModel: "llama-3" as CorpusEntry["llmModel"] });
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("llmModel"))).toBe(true);
  });

  it("accepts null llmModel", () => {
    const entry = makeEntry({ llmModel: null, source: "ai" });
    expect(validateEntry(entry)).toEqual([]);
  });

  it("catches invalid humanizer", () => {
    const entry = makeEntry({
      source: "humanized",
      humanizer: "stealth-writer" as CorpusEntry["humanizer"],
    });
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("humanizer"))).toBe(true);
  });

  it("accepts null humanizer", () => {
    const entry = makeEntry({ humanizer: null, source: "humanized" });
    expect(validateEntry(entry)).toEqual([]);
  });

  it("catches empty text", () => {
    const entry = makeEntry({ text: "" });
    const errors = validateEntry(entry);
    expect(errors).toContain("text must be a non-empty string");
  });

  it("catches whitespace-only text", () => {
    const entry = makeEntry({ text: "   " });
    const errors = validateEntry(entry);
    expect(errors).toContain("text must be a non-empty string");
  });

  it("catches missing metadata", () => {
    const entry = makeEntry();
    // @ts-expect-error — intentionally setting metadata to null
    entry.metadata = null;
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("metadata"))).toBe(true);
  });

  it("catches negative wordCount", () => {
    const entry = makeEntry();
    entry.metadata.wordCount = -1;
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("wordCount"))).toBe(true);
  });

  it("catches invalid collectedAt", () => {
    const entry = makeEntry();
    entry.metadata.collectedAt = "not-a-date";
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("collectedAt"))).toBe(true);
  });

  it("catches invalid qualityFlag", () => {
    const entry = makeEntry();
    entry.metadata.qualityFlag = "unknown" as CorpusEntry["metadata"]["qualityFlag"];
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("qualityFlag"))).toBe(true);
  });

  it("catches invalid sourceUrl type", () => {
    const entry = makeEntry();
    entry.metadata.sourceUrl = 42 as unknown as string;
    const errors = validateEntry(entry);
    expect(errors.some((e) => e.includes("sourceUrl"))).toBe(true);
  });

  it("accepts optional sourceUrl when string", () => {
    const entry = makeEntry();
    entry.metadata.sourceUrl = "https://example.com/paper";
    expect(validateEntry(entry)).toEqual([]);
  });

  it("collects multiple errors at once", () => {
    const entry = makeEntry({
      source: "invalid" as CorpusEntry["source"],
      domain: "invalid" as CorpusEntry["domain"],
      language: "es" as CorpusEntry["language"],
      text: "",
    });
    const errors = validateEntry(entry);
    expect(errors.length).toBeGreaterThanOrEqual(4);
  });
});

// ===========================================================================
// computeChecksum
// ===========================================================================

describe("computeChecksum", () => {
  it("returns a 64-character hex string (SHA-256)", () => {
    const entries = makeEntries(3);
    const checksum = computeChecksum(entries);
    expect(checksum).toMatch(/^[a-f0-9]{64}$/);
  });

  it("is deterministic — same input yields same hash", () => {
    const entries = makeEntries(5);
    const a = computeChecksum(entries);
    const b = computeChecksum(entries);
    expect(a).toBe(b);
  });

  it("is independent of insertion order (sorted by id)", () => {
    const entries = makeEntries(5);
    const a = computeChecksum(entries);
    const reversed = [...entries].reverse();
    const b = computeChecksum(reversed);
    expect(a).toBe(b);
  });

  it("differs for different content", () => {
    const entries = makeEntries(3);
    const a = computeChecksum(entries);
    const modified = makeEntries(3, { text: "Completely different text here." });
    const b = computeChecksum(modified);
    expect(a).not.toBe(b);
  });

  it("handles empty array", () => {
    const checksum = computeChecksum([]);
    expect(checksum).toMatch(/^[a-f0-9]{64}$/);
  });
});

// ===========================================================================
// computeManifest
// ===========================================================================

describe("computeManifest", () => {
  it("produces a valid CorpusManifest", () => {
    const entries = makeEntries(10);
    const manifest = computeManifest(entries, CORPUS_DEFINITIONS[0]);

    expect(manifest.corpusId).toBe("S-001");
    expect(manifest.name).toBe("Corpus Académique");
    expect(manifest.currentSize).toBe(10);
    expect(manifest.targetSize).toBe(500);
    expect(manifest.language).toEqual(["fr", "en"]);
    expect(manifest.version).toBe("2026.07.0");
    expect(manifest.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.lastUpdated).toBeTruthy();
    expect(manifest.stats).toBeDefined();
  });

  it("computes correct word stats", () => {
    // 3 entries with word counts: 50, 60, 70
    const entries = makeEntries(3);
    const manifest = computeManifest(entries, CORPUS_DEFINITIONS[0]);

    expect(manifest.stats.totalWords).toBe(180); // 50 + 60 + 70
    expect(manifest.stats.avgWordCount).toBe(60);
    expect(manifest.stats.minWordCount).toBe(50);
    expect(manifest.stats.maxWordCount).toBe(70);
    expect(manifest.stats.avgSentenceCount).toBeCloseTo(4.0, 1); // (3+4+5)/3
  });

  it("computes source distribution", () => {
    const entries = [
      makeEntry({ id: "a", source: "human" }),
      makeEntry({ id: "b", source: "human" }),
      makeEntry({ id: "c", source: "ai" }),
    ];
    const manifest = computeManifest(entries, CORPUS_DEFINITIONS[0]);

    expect(manifest.stats.sourceDistribution).toEqual({ human: 2, ai: 1 });
  });

  it("computes domain distribution", () => {
    const entries = [
      makeEntry({ id: "a", domain: "academic" }),
      makeEntry({ id: "b", domain: "academic" }),
      makeEntry({ id: "c", domain: "creative" }),
    ];
    const manifest = computeManifest(entries, CORPUS_DEFINITIONS[0]);

    expect(manifest.stats.domainDistribution).toEqual({ academic: 2, creative: 1 });
  });

  it("handles empty entries gracefully", () => {
    const manifest = computeManifest([], CORPUS_DEFINITIONS[1]);

    expect(manifest.currentSize).toBe(0);
    expect(manifest.stats.totalWords).toBe(0);
    expect(manifest.stats.avgWordCount).toBe(0);
    expect(manifest.stats.minWordCount).toBe(0);
    expect(manifest.stats.maxWordCount).toBe(0);
    expect(manifest.stats.sourceDistribution).toEqual({});
    expect(manifest.stats.domainDistribution).toEqual({});
  });

  it("rounds avgWordCount to 2 decimal places", () => {
    // word counts: 10, 20, 30 → avg = 20.0
    const entries = [
      makeEntry({ id: "a", metadata: { ...makeEntry().metadata, wordCount: 10, sentenceCount: 1, charCount: 60 } }),
      makeEntry({ id: "b", metadata: { ...makeEntry().metadata, wordCount: 20, sentenceCount: 2, charCount: 120 } }),
      makeEntry({ id: "c", metadata: { ...makeEntry().metadata, wordCount: 30, sentenceCount: 3, charCount: 180 } }),
    ];
    const manifest = computeManifest(entries, CORPUS_DEFINITIONS[0]);

    // avg = 20, already exact — check no floating point drift
    const decimalPlaces = (manifest.stats.avgWordCount.toString().split(".")[1] || "").length;
    expect(decimalPlaces).toBeLessThanOrEqual(2);
  });
});

// ===========================================================================
// CORPUS_DEFINITIONS
// ===========================================================================

describe("CORPUS_DEFINITIONS", () => {
  it("has exactly 8 definitions", () => {
    expect(CORPUS_DEFINITIONS).toHaveLength(8);
  });

  it("covers S-001 through S-008", () => {
    const ids = CORPUS_DEFINITIONS.map((d) => d.corpusId);
    expect(ids).toEqual(["S-001", "S-002", "S-003", "S-004", "S-005", "S-006", "S-007", "S-008"]);
  });

  it("S-001 targets 500 academic texts", () => {
    const s001 = CORPUS_DEFINITIONS[0];
    expect(s001.name).toBe("Corpus Académique");
    expect(s001.targetSize).toBe(500);
    expect(s001.language).toEqual(["fr", "en"]);
  });

  it("S-002 targets 500 journalistic texts", () => {
    const s002 = CORPUS_DEFINITIONS[1];
    expect(s002.name).toBe("Corpus Journalistique");
    expect(s002.targetSize).toBe(500);
  });

  it("S-003 targets 300 technical texts", () => {
    const s003 = CORPUS_DEFINITIONS[2];
    expect(s003.name).toBe("Corpus Technique");
    expect(s003.targetSize).toBe(300);
  });

  it("S-004 targets 1000 AI-generated texts", () => {
    const s004 = CORPUS_DEFINITIONS[3];
    expect(s004.name).toBe("Corpus IA Générée");
    expect(s004.targetSize).toBe(1000);
    expect(s004.description).toContain("250");
    expect(s004.description).toContain("gpt-5");
    expect(s004.description).toContain("mistral");
  });

  it("S-005 targets 300 humanized texts", () => {
    const s005 = CORPUS_DEFINITIONS[4];
    expect(s005.name).toBe("Corpus Humanisé");
    expect(s005.targetSize).toBe(300);
    expect(s005.description).toContain("QuillBot");
  });

  it("S-006 targets 1500 essay texts (artem9k)", () => {
    const s006 = CORPUS_DEFINITIONS[5];
    expect(s006.name).toBe("Corpus AI Text Detection Pile");
    expect(s006.targetSize).toBe(1500);
    expect(s006.language).toEqual(["en"]);
    expect(s006.description).toContain("artem9k");
  });

  it("S-007 targets 1300 cross-domain texts", () => {
    const s007 = CORPUS_DEFINITIONS[6];
    expect(s007.name).toBe("Corpus Multilingue Cross-Domain");
    expect(s007.targetSize).toBe(1300);
    expect(s007.language).toEqual(["en"]);
    expect(s007.description).toContain("MULTITuDE");
  });

  it("S-008 targets 1030 multilingual texts (FR/EN/AR)", () => {
    const s008 = CORPUS_DEFINITIONS[7];
    expect(s008.name).toBe("Corpus MULTITuDE Multilingue");
    expect(s008.targetSize).toBe(1030);
    expect(s008.language).toEqual(["fr", "en", "ar"]);
    expect(s008.description).toContain("MULTITuDE");
    expect(s008.description).toContain("Aya-23");
  });

  it("all definitions share the same version", () => {
    const versions = new Set(CORPUS_DEFINITIONS.map((d) => d.version));
    expect(versions.size).toBe(1);
  });

  it("all definitions include both fr and en (except S-006/S-007 en-only and S-008 trilingual)", () => {
    for (const def of CORPUS_DEFINITIONS) {
      if (def.corpusId === "S-006" || def.corpusId === "S-007") {
        expect(def.language).toEqual(["en"]);
      } else if (def.corpusId === "S-008") {
        expect(def.language).toContain("fr");
        expect(def.language).toContain("en");
        expect(def.language).toContain("ar");
      } else {
        expect(def.language).toContain("fr");
        expect(def.language).toContain("en");
      }
    }
  });
});