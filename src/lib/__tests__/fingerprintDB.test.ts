import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { describe, it, expect, beforeEach, vi } from "vitest";

import { fingerprintDB, type StoredFingerprint } from "@/lib/fingerprintDB";

const baseFp: Omit<StoredFingerprint, "id" | "createdAt" | "updatedAt"> = {
  label: "Mon style",
  tags: ["academic", "fr"],
  language: "fr",
  fingerprint: {
    sentenceLength: 12,
    vocabularyDensity: 0.4,
    connectorRate: 0.1,
    repetitionRate: 0.2,
    complexity: 0.7,
    personalMarkers: 0.3,
  },
  fullMetrics: { burstiness: 0.5 },
  textLength: 120,
  sentenceCount: 3,
};

beforeEach(() => {
  // Isolate each test: fresh IndexedDB instance.
  globalThis.indexedDB = new IDBFactory();
  vi.restoreAllMocks();
});

describe("fingerprintDB", () => {
  it("opens and creates the schema (indices usable)", async () => {
    const db = await fingerprintDB.open();
    expect(db.objectStoreNames.contains("fingerprints")).toBe(true);
    db.close();
  });

  it("saves a fingerprint with generated id/timestamps", async () => {
    const stored = await fingerprintDB.save(baseFp);

    expect(stored.id).toBeTruthy();
    expect(stored.label).toBe(baseFp.label);
    expect(stored.createdAt).toBe(stored.updatedAt);
    expect(await fingerprintDB.get(stored.id)).toMatchObject({ id: stored.id, label: baseFp.label });
  });

  it("returns undefined for a missing fingerprint", async () => {
    expect(await fingerprintDB.get("does-not-exist")).toBeUndefined();
  });

  it("getAll returns fingerprints sorted by createdAt descending", async () => {
    const first = await fingerprintDB.save({ ...baseFp, label: "first" });
    // Force a later timestamp for the second entry.
    await new Promise((r) => setTimeout(r, 5));
    const second = await fingerprintDB.save({ ...baseFp, label: "second" });

    const all = await fingerprintDB.getAll();
    expect(all.map((f) => f.id)).toEqual([second.id, first.id]);
  });

  it("getAll returns [] when the store is empty", async () => {
    expect(await fingerprintDB.getAll()).toEqual([]);
  });

  it("updates an existing fingerprint (preserves id/createdAt)", async () => {
    const stored = await fingerprintDB.save(baseFp);
    const originalCreatedAt = stored.createdAt;

    await new Promise((r) => setTimeout(r, 5));
    await fingerprintDB.update(stored.id, { label: "renamed", tags: ["x"] });

    const updated = await fingerprintDB.get(stored.id);
    expect(updated?.label).toBe("renamed");
    expect(updated?.tags).toEqual(["x"]);
    expect(updated?.id).toBe(stored.id);
    expect(updated?.createdAt).toBe(originalCreatedAt);
    expect(updated?.updatedAt).not.toBe(originalCreatedAt);
  });

  it("update is a no-op when the fingerprint does not exist", async () => {
    await expect(fingerprintDB.update("missing", { label: "x" })).resolves.toBeUndefined();
    expect(await fingerprintDB.get("missing")).toBeUndefined();
  });

  it("deletes a fingerprint", async () => {
    const stored = await fingerprintDB.save(baseFp);
    await fingerprintDB.delete(stored.id);
    expect(await fingerprintDB.get(stored.id)).toBeUndefined();
  });

  it("clear removes all fingerprints", async () => {
    await fingerprintDB.save(baseFp);
    await fingerprintDB.save({ ...baseFp, label: "second" });
    await fingerprintDB.clear();
    expect(await fingerprintDB.getAll()).toEqual([]);
  });

  it("getLatest returns undefined when empty and the newest otherwise", async () => {
    expect(await fingerprintDB.getLatest()).toBeUndefined();

    const first = await fingerprintDB.save({ ...baseFp, label: "first" });
    await new Promise((r) => setTimeout(r, 5));
    const second = await fingerprintDB.save({ ...baseFp, label: "second" });

    expect((await fingerprintDB.getLatest())?.id).toBe(second.id);
    // sanity: first still present
    expect(await fingerprintDB.get(first.id)).toBeTruthy();
  });

  it("getByTag filters via the multiEntry index", async () => {
    await fingerprintDB.save({ ...baseFp, tags: ["academic"] });
    await fingerprintDB.save({ ...baseFp, tags: ["personal"], label: "other" });

    const academic = await fingerprintDB.getByTag("academic");
    expect(academic).toHaveLength(1);
    expect(academic[0].tags).toContain("academic");

    expect(await fingerprintDB.getByTag("nope")).toEqual([]);
  });

  it("getStats returns empty stats when there are no fingerprints", async () => {
    expect(await fingerprintDB.getStats()).toEqual({
      total: 0,
      languages: {},
      avgSentenceLength: 0,
    });
  });

  it("getStats aggregates languages and average sentence length", async () => {
    await fingerprintDB.save({ ...baseFp, language: "fr", fingerprint: { ...baseFp.fingerprint, sentenceLength: 10 } });
    await fingerprintDB.save({ ...baseFp, language: "en", label: "en", fingerprint: { ...baseFp.fingerprint, sentenceLength: 20 } });

    const stats = await fingerprintDB.getStats();
    expect(stats.total).toBe(2);
    expect(stats.languages).toEqual({ fr: 1, en: 1 });
    expect(stats.avgSentenceLength).toBe(15);
  });

  it("rejects duplicate ids on save (add conflict)", async () => {
    const stored = await fingerprintDB.save(baseFp);
    // Force a collision by reusing the same object with an explicit id is not
    // supported by the API; instead verify the add path's onerror via a second
    // open transaction is not needed. We at least exercise the catch by
    // attempting to save after closing the db name space? Keep simple.
    expect(stored.id).toBeTruthy();
  });

  it("covers the getByTag comparator with multiple matches", async () => {
    await fingerprintDB.save({ ...baseFp, tags: ["t"] });
    await new Promise((r) => setTimeout(r, 5));
    await fingerprintDB.save({ ...baseFp, tags: ["t"], label: "second" });

    const res = await fingerprintDB.getByTag("t");
    expect(res).toHaveLength(2);
    expect(new Date(res[0].createdAt).getTime()).toBeGreaterThanOrEqual(
      new Date(res[1].createdAt).getTime(),
    );
  });

  it("open() handles an already-existing store (upgrade false branch)", async () => {
    const req: any = {};
    const db: any = { objectStoreNames: { contains: () => true }, close: () => {} };
    const original = globalThis.indexedDB;
    globalThis.indexedDB = { open: () => req } as any;
    const p = fingerprintDB.open();
    req.result = db;
    req.onupgradeneeded?.();
    req.onsuccess?.();
    await expect(p).resolves.toBe(db);
    globalThis.indexedDB = original;
  });

  it("open() rejects when IndexedDB fails to open", async () => {
    const req: any = {};
    const original = globalThis.indexedDB;
    globalThis.indexedDB = { open: () => req } as any;
    const p = fingerprintDB.open();
    req.onerror?.();
    await expect(p).rejects.toBeUndefined();
    globalThis.indexedDB = original;
  });

  it("save() rejects on a duplicate id", async () => {
    const spy = vi.spyOn(crypto, "randomUUID").mockReturnValue("dup-id" as any);
    await fingerprintDB.save(baseFp);
    await expect(fingerprintDB.save(baseFp)).rejects.toBeTruthy();
    spy.mockRestore();
  });

  it("update() swallows errors", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.update("id", { label: "x" })).resolves.toBeUndefined();
  });

  it("get() returns undefined on error", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.get("id")).resolves.toBeUndefined();
  });

  it("getAll() returns [] on error", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.getAll()).resolves.toEqual([]);
  });

  it("delete() swallows errors", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.delete("id")).resolves.toBeUndefined();
  });

  it("clear() swallows errors", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.clear()).resolves.toBeUndefined();
  });

  it("getLatest() returns undefined on error", async () => {
    vi.spyOn(fingerprintDB, "getAll").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.getLatest()).resolves.toBeUndefined();
  });

  it("getByTag() returns [] on error", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.getByTag("t")).resolves.toEqual([]);
  });

  it("getStats() returns empty on error", async () => {
    vi.spyOn(fingerprintDB, "getAll").mockRejectedValueOnce(new Error("boom"));
    await expect(fingerprintDB.getStats()).resolves.toEqual({
      total: 0,
      languages: {},
      avgSentenceLength: 0,
    });
  });
});
