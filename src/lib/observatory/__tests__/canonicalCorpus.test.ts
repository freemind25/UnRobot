/**
 * V3-S001 — Tests for the 5 canonical reference corpora
 */

import { describe, it, expect } from "vitest";

import {
  CORPUS_ACADEMIC,
  CORPUS_JOURNALISTIC,
  CORPUS_TECHNICAL,
  CORPUS_AI_GENERATED,
  CORPUS_HUMANIZED,
  CORPUS_ESSAY,
  CORPUS_CROSSDOMAIN,
  CORPUS_MULTITUDE,
  ALL_CANONICAL_CORPORA,
} from "../canonicalCorpus";
import {
  validateEntry,
  computeCorpusStats,
  computeManifest,
  CORPUS_DEFINITIONS,
  type CorpusEntry,
} from "../corpusSchema";

// ---------------------------------------------------------------------------
// 1. Corpus sizes
// ---------------------------------------------------------------------------

describe("corpus entry counts", () => {
  it("S-001 (Academic) has 6 entries", () => {
    expect(CORPUS_ACADEMIC).toHaveLength(6);
  });

  it("S-002 (Journalistic) has 6 entries", () => {
    expect(CORPUS_JOURNALISTIC).toHaveLength(6);
  });

  it("S-003 (Technical) has 6 entries", () => {
    expect(CORPUS_TECHNICAL).toHaveLength(6);
  });

  it("S-004 (AI Multi-Model) has 8 entries", () => {
    expect(CORPUS_AI_GENERATED).toHaveLength(8);
  });

  it("S-005 (Humanized) has 4 entries", () => {
    expect(CORPUS_HUMANIZED).toHaveLength(4);
  });

  it("S-006 (Essay) has 6 entries", () => {
    expect(CORPUS_ESSAY).toHaveLength(6);
  });

  it("S-007 (Cross-Domain) has 6 entries", () => {
    expect(CORPUS_CROSSDOMAIN).toHaveLength(6);
  });

  it("S-008 (MULTITuDE) has 6 entries", () => {
    expect(CORPUS_MULTITUDE).toHaveLength(6);
    expect(CORPUS_MULTITUDE.filter((e) => e.language === "fr")).toHaveLength(2);
    expect(CORPUS_MULTITUDE.filter((e) => e.language === "en")).toHaveLength(2);
    expect(CORPUS_MULTITUDE.filter((e) => e.language === "ar")).toHaveLength(2);
  });

  it("total is 48 entries", () => {
    expect(ALL_CANONICAL_CORPORA).toHaveLength(48);
  });
});

// ---------------------------------------------------------------------------
// 2. Every entry passes validateEntry with 0 errors
// ---------------------------------------------------------------------------

describe("entry validation", () => {
  for (const entry of ALL_CANONICAL_CORPORA) {
    it(`entry ${entry.id} passes validateEntry()`, () => {
      const errors = validateEntry(entry);
      expect(errors).toHaveLength(0);
    });
  }
});

// ---------------------------------------------------------------------------
// 3. Language balance: at least 2 entries per language per corpus
// ---------------------------------------------------------------------------

describe("language balance", () => {
  const corpora: [string, CorpusEntry[]][] = [
    ["S-001", CORPUS_ACADEMIC],
    ["S-002", CORPUS_JOURNALISTIC],
    ["S-003", CORPUS_TECHNICAL],
    ["S-004", CORPUS_AI_GENERATED],
    ["S-005", CORPUS_HUMANIZED],
  ];

  for (const [name, corpus] of corpora) {
    it(`${name} has at least 2 FR entries`, () => {
      const frCount = corpus.filter((e) => e.language === "fr").length;
      expect(frCount).toBeGreaterThanOrEqual(2);
    });

    it(`${name} has at least 2 EN entries`, () => {
      const enCount = corpus.filter((e) => e.language === "en").length;
      expect(enCount).toBeGreaterThanOrEqual(2);
    });
  }
});

// ---------------------------------------------------------------------------
// 4. Source distribution
// ---------------------------------------------------------------------------

describe("source distribution", () => {
  it("AI corpus (S-004) has only 'ai' source", () => {
    for (const entry of CORPUS_AI_GENERATED) {
      expect(entry.source).toBe("ai");
    }
  });

  it("Academic corpus (S-001) has at least 1 'human' source", () => {
    const humanCount = CORPUS_ACADEMIC.filter((e) => e.source === "human").length;
    expect(humanCount).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------------------
// 5. Text quality: every text has > 50 words
// ---------------------------------------------------------------------------

describe("text quality", () => {
  for (const entry of ALL_CANONICAL_CORPORA) {
    it(`entry ${entry.id} has > 50 words (got ${entry.metadata.wordCount})`, () => {
      expect(entry.metadata.wordCount).toBeGreaterThan(50);
    });
  }
});

// ---------------------------------------------------------------------------
// 6. computeCorpusStats works on each corpus
// ---------------------------------------------------------------------------

describe("computeCorpusStats", () => {
  const corpora: [string, CorpusEntry[]][] = [
    ["S-001", CORPUS_ACADEMIC],
    ["S-002", CORPUS_JOURNALISTIC],
    ["S-003", CORPUS_TECHNICAL],
    ["S-004", CORPUS_AI_GENERATED],
    ["S-005", CORPUS_HUMANIZED],
  ];

  for (const [name, corpus] of corpora) {
    it(`${name}: computeCorpusStats returns valid stats`, () => {
      const stats = computeCorpusStats(corpus);
      expect(stats.totalSamples).toBe(corpus.length);
      expect(stats.avgWordCount).toBeGreaterThan(0);
      expect(stats.minWordCount).toBeGreaterThan(0);
      expect(stats.maxWordCount).toBeGreaterThanOrEqual(stats.minWordCount);
      expect(stats.avgSentenceCount).toBeGreaterThan(0);
      expect(typeof stats.domainDistribution).toBe("object");
      expect(typeof stats.lengthDistribution).toBe("object");
    });
  }
});

// ---------------------------------------------------------------------------
// 7. computeManifest produces valid manifests for each corpus
// ---------------------------------------------------------------------------

describe("computeManifest", () => {
  const corpora: [string, CorpusEntry[], number][] = [
    ["S-001", CORPUS_ACADEMIC, 0],
    ["S-002", CORPUS_JOURNALISTIC, 1],
    ["S-003", CORPUS_TECHNICAL, 2],
    ["S-004", CORPUS_AI_GENERATED, 3],
    ["S-005", CORPUS_HUMANIZED, 4],
  ];

  for (const [corpusId, entries, defIdx] of corpora) {
    it(`${corpusId}: computeManifest produces a valid manifest`, () => {
      const definition = CORPUS_DEFINITIONS[defIdx];
      const manifest = computeManifest(entries, definition);

      expect(manifest.corpusId).toBe(corpusId);
      expect(manifest.currentSize).toBe(entries.length);
      expect(manifest.checksum).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.stats.totalWords).toBeGreaterThan(0);
      expect(manifest.stats.avgWordCount).toBeGreaterThan(0);
      expect(manifest.stats.minWordCount).toBeGreaterThan(0);
      expect(manifest.stats.maxWordCount).toBeGreaterThanOrEqual(manifest.stats.minWordCount);
      expect(manifest.stats.avgSentenceCount).toBeGreaterThan(0);
      expect(typeof manifest.stats.sourceDistribution).toBe("object");
      expect(typeof manifest.stats.domainDistribution).toBe("object");
      expect(manifest.language).toEqual(definition.language);
      expect(manifest.targetSize).toBe(definition.targetSize);
    });
  }
});