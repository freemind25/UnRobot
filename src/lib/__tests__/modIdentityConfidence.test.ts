import { describe, it, expect, vi, beforeEach } from "vitest";
import { refreshIdentityCache, clearIdentityCache, modIdentityConfidence } from "../modIdentityConfidence";
import type { AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

const getLatestMock = vi.fn();

vi.mock("@/lib/fingerprintDB", () => ({
  fingerprintDB: { getLatest: getLatestMock },
}));

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

const text = "Ceci est un texte de test suffisamment long pour permettre une analyse complete par le moteur UnRobot. Il contient plusieurs phrases avec des structures variees.";

const storedFp = {
  id: "fp-1",
  label: "Mon style",
  tags: ["fr"],
  language: "fr" as const,
  fingerprint: {
    sentenceLength: 12,
    vocabularyDensity: 0.6,
    connectorRate: 0.05,
    repetitionRate: 0.3,
    complexity: 5,
    personalMarkers: 0.2,
  },
  textLength: 100,
  sentenceCount: 2,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
};

describe("modIdentityConfidence", () => {
  beforeEach(() => {
    clearIdentityCache();
    getLatestMock.mockReset();
  });

  it("returns no_profile when cache not loaded (undefined)", () => {
    const ctx = buildCtx(text);
    const res = modIdentityConfidence.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_profile");
  });

  it("returns no_profile when cache is null (no fingerprint)", async () => {
    getLatestMock.mockResolvedValue(undefined);
    await refreshIdentityCache();
    const ctx = buildCtx(text);
    const res = modIdentityConfidence.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_profile");
  });

  it("returns no_profile on IndexedDB failure", async () => {
    getLatestMock.mockRejectedValue(new Error("IDB error"));
    await refreshIdentityCache();
    const ctx = buildCtx(text);
    const res = modIdentityConfidence.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_profile");
  });

  it("returns no_profile when text has no words", async () => {
    getLatestMock.mockResolvedValue(storedFp);
    await refreshIdentityCache();
    const ctx = buildCtx("");
    const res = modIdentityConfidence.execute("", ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_profile");
  });

  it("returns matched path with similarity and dimensionDeltas", async () => {
    getLatestMock.mockResolvedValue(storedFp);
    await refreshIdentityCache();
    const ctx = buildCtx(text);
    const res = modIdentityConfidence.execute(text, ctx);
    expect(res.data?.status).toBe("matched");
    expect(typeof res.score).toBe("number");
    expect(res.data?.storedLabel).toBe("Mon style");
    expect(typeof res.data?.dimensionDeltas).toBe("string");
    const deltas = JSON.parse(res.data?.dimensionDeltas as string);
    expect(Array.isArray(deltas)).toBe(true);
    expect(deltas.length).toBe(6);
  });

  it("clearIdentityCache resets cache to undefined", async () => {
    getLatestMock.mockResolvedValue(storedFp);
    await refreshIdentityCache();
    clearIdentityCache();
    const ctx = buildCtx(text);
    const res = modIdentityConfidence.execute(text, ctx);
    expect(res.data?.status).toBe("no_profile");
  });
});
