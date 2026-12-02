import { describe, it, expect, vi, beforeEach } from "vitest";
import { refreshDriftCache, clearDriftCache, modStyleDrift } from "../modStyleDrift";
import type { AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

const getAllMock = vi.fn();

vi.mock("@/lib/fingerprintDB", () => ({
  fingerprintDB: { getAll: getAllMock },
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

describe("modStyleDrift", () => {
  beforeEach(() => {
    clearDriftCache();
    getAllMock.mockReset();
  });

  it("returns no_history when cache not loaded (undefined)", () => {
    const ctx = buildCtx(text);
    const res = modStyleDrift.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_history");
  });

  it("returns no_history when cache is null (empty history)", async () => {
    getAllMock.mockResolvedValue(undefined);
    await refreshDriftCache();
    const ctx = buildCtx(text);
    const res = modStyleDrift.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_history");
  });

  it("returns no_history on IndexedDB failure", async () => {
    getAllMock.mockRejectedValue(new Error("IDB error"));
    await refreshDriftCache();
    const ctx = buildCtx(text);
    const res = modStyleDrift.execute(text, ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_history");
  });

  it("returns no_history when text has no words", async () => {
    getAllMock.mockResolvedValue([storedFp]);
    await refreshDriftCache();
    const ctx = buildCtx("");
    const res = modStyleDrift.execute("", ctx);
    expect(res.score).toBe(-1);
    expect(res.data?.status).toBe("no_history");
  });

  it("returns matched path with similarity and dimensionDeltas", async () => {
    getAllMock.mockResolvedValue([storedFp, { ...storedFp, id: "fp-2" }]);
    await refreshDriftCache();
    const ctx = buildCtx(text);
    const res = modStyleDrift.execute(text, ctx);
    expect(res.data?.status).toBe("matched");
    expect(typeof res.score).toBe("number");
    expect(res.data?.historyCount).toBe(2);
    expect(typeof res.data?.dimensionDeltas).toBe("string");
    const deltas = JSON.parse(res.data?.dimensionDeltas as string);
    expect(Array.isArray(deltas)).toBe(true);
    expect(deltas.length).toBe(6);
  });

  it("clearDriftCache resets cache to undefined", async () => {
    getAllMock.mockResolvedValue([storedFp]);
    await refreshDriftCache();
    clearDriftCache();
    const ctx = buildCtx(text);
    const res = modStyleDrift.execute(text, ctx);
    expect(res.data?.status).toBe("no_history");
  });
});
