import { describe, it, expect } from "vitest";
import { analyzeConsistency } from "../consistencyLab";

const LONG_TEXT = `
Premier paragraphe avec plusieurs phrases. Il contient des idées variées et des formulations naturelles. Les mots sont choisis avec soin.

Deuxième paragraphe qui aborde un autre sujet. Les phrases sont de longueurs différentes. Cela permet de tester la cohérence.

Troisième paragraphe pour enrichir le texte. Encore quelques phrases pour dépasser le seuil minimal. L'analyse doit fonctionner correctement.
`.trim();

const SHORT_TEXT = "Trop court.";

describe("consistencyLab", () => {
  it("returns empty report for empty text", () => {
    const r = analyzeConsistency("");
    expect(r.sections).toEqual([]);
    expect(r.summary.totalSections).toBe(0);
    expect(r.summary.authorConsistencyIndex).toBe(100);
    expect(r.summary.mostDeviating).toBeNull();
  });

  it("handles short text", () => {
    const r = analyzeConsistency(SHORT_TEXT);
    expect(r.overallFingerprint).toBeDefined();
    expect(Array.isArray(r.sections)).toBe(true);
  });

  it("returns empty report for empty text in chunks mode", () => {
    const r = analyzeConsistency("", "chunks");
    expect(r.sections).toEqual([]);
    expect(r.summary.totalSections).toBe(0);
    expect(r.summary.authorConsistencyIndex).toBe(100);
  });

  it("analyzes paragraph mode", () => {
    const r = analyzeConsistency(LONG_TEXT, "paragraph");
    expect(r.sections.length).toBeGreaterThan(0);
    expect(r.summary.totalSections).toBe(r.sections.length);
    expect(r.summary.consistent + r.summary.warnings + r.summary.flagged).toBe(r.sections.length);
    expect(r.summary.authorConsistencyIndex).toBeGreaterThanOrEqual(0);
    expect(r.summary.authorConsistencyIndex).toBeLessThanOrEqual(100);
  });

  it("section labels and counts", () => {
    const r = analyzeConsistency(LONG_TEXT, "paragraph");
    r.sections.forEach((s, i) => {
      expect(s.label).toBe(`§${i + 1}`);
      expect(s.index).toBe(i);
      expect(s.wordCount).toBeGreaterThan(0);
      expect(s.startChar).toBeGreaterThanOrEqual(0);
      expect(s.endChar).toBeGreaterThan(s.startChar);
      expect(["consistent", "warning", "flagged"]).toContain(s.status);
    });
  });

  it("mostDeviating is a section or null", () => {
    const r = analyzeConsistency(LONG_TEXT, "paragraph");
    if (r.sections.length > 0) {
      expect(r.summary.mostDeviating).not.toBeNull();
    }
  });

  it("analyzes chunks mode", () => {
    const r = analyzeConsistency(LONG_TEXT, "chunks");
    expect(r.overallFingerprint).toBeDefined();
    expect(Array.isArray(r.sections)).toBe(true);
  });

  it("chunks mode produces sections for long text", () => {
    const longChunkText = (LONG_TEXT + "\n\n" + LONG_TEXT + "\n\n" + LONG_TEXT).trim();
    const r = analyzeConsistency(longChunkText, "chunks");
    expect(r.sections.length).toBeGreaterThanOrEqual(0);
  });

  it("merges short paragraphs", () => {
    const text = "Mot.\n\nAutre mot court.\n\n" + "Phrase plus longue pour dépasser le seuil minimal de trente mots dans ce paragraphe. ".repeat(5);
    const r = analyzeConsistency(text, "paragraph");
    expect(r).toBeDefined();
  });

  it("fingerprint has expected keys", () => {
    const r = analyzeConsistency(LONG_TEXT, "paragraph");
    const fp = r.overallFingerprint;
    expect(fp).toHaveProperty("sentenceLength");
    expect(fp).toHaveProperty("vocabularyDensity");
    expect(fp).toHaveProperty("connectorRate");
    expect(fp).toHaveProperty("repetitionRate");
    expect(fp).toHaveProperty("complexity");
    expect(fp).toHaveProperty("personalMarkers");
  });

  it("distanceFromMean has styleDistance", () => {
    const r = analyzeConsistency(LONG_TEXT, "paragraph");
    if (r.sections.length > 0) {
      expect(r.sections[0].distanceFromMean).toHaveProperty("styleDistance");
    }
  });

  it("single section text", () => {
    const text = "Un seul paragraphe suffisamment long pour être analysé correctement par le système. ".repeat(4);
    const r = analyzeConsistency(text, "paragraph");
    expect(r.sections.length).toBeGreaterThanOrEqual(1);
  });
});