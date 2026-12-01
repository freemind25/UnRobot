import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeEvolution } from "../evolutionEngine";
import type { StoredFingerprint } from "@/lib/fingerprintDB";

const getAllMock = vi.fn();
const getByTagMock = vi.fn();

vi.mock("@/lib/fingerprintDB", () => ({
  fingerprintDB: { getAll: getAllMock, getByTag: getByTagMock },
}));

function makeFp(
  id: string,
  createdAt: string,
  overrides: Partial<StoredFingerprint["fingerprint"]> = {},
  tags: string[] = [],
): StoredFingerprint {
  return {
    id,
    label: `fp-${id}`,
    tags,
    language: "fr",
    fingerprint: {
      sentenceLength: 10,
      vocabularyDensity: 0.5,
      connectorRate: 0.04,
      repetitionRate: 0.2,
      complexity: 4,
      personalMarkers: 0.1,
      ...overrides,
    },
    textLength: 100,
    sentenceCount: 2,
    createdAt,
    updatedAt: createdAt,
  };
}

describe("computeEvolution", () => {
  beforeEach(() => {
    getAllMock.mockReset();
    getByTagMock.mockReset();
  });

  it("returns hasEnoughData false when no fingerprints", async () => {
    getAllMock.mockResolvedValue([]);
    const res = await computeEvolution();
    expect(res.fingerprints).toEqual([]);
    expect(res.dimensionTrends).toEqual([]);
    expect(res.overallChange).toBe(0);
    expect(res.period).toEqual({ start: "", end: "" });
    expect(res.hasEnoughData).toBe(false);
  });

  it("returns hasEnoughData false when only one fingerprint", async () => {
    getAllMock.mockResolvedValue([makeFp("a", "2024-01-01T00:00:00.000Z")]);
    const res = await computeEvolution();
    expect(res.fingerprints).toHaveLength(1);
    expect(res.hasEnoughData).toBe(false);
    expect(res.dimensionTrends).toEqual([]);
  });

  it("computes trends for all 6 dimensions with two fingerprints", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { sentenceLength: 10 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { sentenceLength: 20 }),
    ]);
    const res = await computeEvolution();
    expect(res.hasEnoughData).toBe(true);
    expect(res.dimensionTrends).toHaveLength(6);
    const sl = res.dimensionTrends.find((d) => d.dimension === "sentenceLength")!;
    expect(sl.firstValue).toBe(10);
    expect(sl.lastValue).toBe(20);
    expect(sl.change).toBe(100);
    expect(sl.trend).toBe("up");
    expect(sl.values).toHaveLength(2);
    expect(res.period).toEqual({
      start: "2024-01-01T00:00:00.000Z",
      end: "2024-02-01T00:00:00.000Z",
    });
  });

  it("sorts fingerprints by createdAt ascending", async () => {
    getAllMock.mockResolvedValue([
      makeFp("b", "2024-02-01T00:00:00.000Z"),
      makeFp("a", "2024-01-01T00:00:00.000Z"),
    ]);
    const res = await computeEvolution();
    expect(res.fingerprints.map((f) => f.id)).toEqual(["a", "b"]);
  });

  it("uses getByTag when tag provided", async () => {
    getByTagMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z"),
      makeFp("b", "2024-02-01T00:00:00.000Z"),
    ]);
    const res = await computeEvolution("academic");
    expect(getByTagMock).toHaveBeenCalledWith("academic");
    expect(getAllMock).not.toHaveBeenCalled();
    expect(res.hasEnoughData).toBe(true);
  });

  it("classifies stable trend when change within +/-5", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { complexity: 10 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { complexity: 10.3 }),
    ]);
    const res = await computeEvolution();
    const c = res.dimensionTrends.find((d) => d.dimension === "complexity")!;
    // change = (0.3/10)*100 = 3.0 -> stable
    expect(c.trend).toBe("stable");
  });

  it("classifies down trend when change < -5", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { personalMarkers: 0.5 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { personalMarkers: 0.1 }),
    ]);
    const res = await computeEvolution();
    const p = res.dimensionTrends.find((d) => d.dimension === "personalMarkers")!;
    expect(p.trend).toBe("down");
  });

  it("handles pctChange edge cases: first 0, last 0", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { connectorRate: 0 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { connectorRate: 0.5 }),
    ]);
    const res = await computeEvolution();
    const c = res.dimensionTrends.find((d) => d.dimension === "connectorRate")!;
    expect(c.change).toBe(100);
    expect(c.firstValue).toBe(0);
    expect(c.lastValue).toBe(0.5);
  });

  it("handles pctChange edge case: both zero", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { repetitionRate: 0 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { repetitionRate: 0 }),
    ]);
    const res = await computeEvolution();
    const r = res.dimensionTrends.find((d) => d.dimension === "repetitionRate")!;
    expect(r.change).toBe(0);
  });

  it("handles pctChange edge case: first 0, last <= 0 -> -100", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", { connectorRate: 0 }),
      makeFp("b", "2024-02-01T00:00:00.000Z", { connectorRate: -0.5 as any }),
    ]);
    const res = await computeEvolution();
    const c = res.dimensionTrends.find((d) => d.dimension === "connectorRate")!;
    expect(c.change).toBe(-100);
  });

  it("computes overallChange as mean of abs changes", async () => {
    getAllMock.mockResolvedValue([
      makeFp("a", "2024-01-01T00:00:00.000Z", {
        sentenceLength: 10,
        vocabularyDensity: 0.5,
        connectorRate: 0.04,
        repetitionRate: 0.2,
        complexity: 4,
        personalMarkers: 0.1,
      }),
      makeFp("b", "2024-02-01T00:00:00.000Z", {
        sentenceLength: 20,
        vocabularyDensity: 0.5,
        connectorRate: 0.04,
        repetitionRate: 0.2,
        complexity: 4,
        personalMarkers: 0.1,
      }),
    ]);
    const res = await computeEvolution();
    // only sentenceLength changes: 100; others 0 -> mean = 100/6 = 16.666 -> 16.7
    expect(res.overallChange).toBe(16.7);
  });
});
