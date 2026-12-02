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
  globalThis.indexedDB = new IDBFactory();
  vi.restoreAllMocks();
});

describe("fingerprintDB", () => {
  it("opens and creates the schema", async () => {
    const db = await fingerprintDB.open();
    expect(db.objectStoreNames.contains("fingerprints")).toBe(true);
    db.close();
  });

  it("opens when the store already exists", async () => {
    const req: any = {};
    const db: any = { objectStoreNames: { contains: () => true }, close: () => {} };
    globalThis.indexedDB = { open: () => req } as any;
    const p = fingerprintDB.open();
    req.result = db;
    req.onupgradeneeded?.();
    req.onsuccess?.();
    await expect(p).resolves.toBe(db);
  });

  it("rejects when IndexedDB fails to open", async () => {
    const req: any = {};
    globalThis.indexedDB = { open: () => req } as any;
    const p = fingerprintDB.open();
    req.onerror?.();
    await expect(p).rejects.toBeUndefined();
  });

  it("saves a fingerprint with generated id/timestamps", async () => {
    const stored = await fingerprintDB.save(baseFp);

    expect(stored.id).toBeTruthy();
    expect(stored.label).toBe(baseFp.label);
    expect(stored.createdAt).toBe(stored.updatedAt);
    expect(await fingerprintDB.get(stored.id)).toMatchObject({ id: stored.id, label: baseFp.label });
  });

  it("rejects a duplicate id", async () => {
    const spy = vi.spyOn(crypto, "randomUUID").mockReturnValue("dup-id" as any);
    await fingerprintDB.save(baseFp);
    await expect(fingerprintDB.save(baseFp)).rejects.toThrow();
    spy.mockRestore();
  });

  it("returns undefined for a missing fingerprint", async () => {
    expect(await fingerprintDB.get("does-not-exist")).toBeUndefined();
  });

  it("getAll returns fingerprints sorted by createdAt descending", async () => {
    await fingerprintDB.save({ ...baseFp, label: "first" });
    await new Promise((r) => setTimeout(r, 5));
    await fingerprintDB.save({ ...baseFp, label: "second" });

    const all = await fingerprintDB.getAll();
    expect(all.map((f) => f.label)).toEqual(["second", "first"]);
  });

  it("getAll returns [] when the store is empty", async () => {
    expect(await fingerprintDB.getAll()).toEqual([]);
  });

  it("updates an existing fingerprint and preserves id/createdAt", async () => {
    const stored = await fingerprintDB.save(baseFp);
    const originalCreatedAt = stored.createdAt;

    await new Promise((r) => setTimeout(r, 5));
    await fingerprintDB.update(stored.id, { label: "renamed", tags: ["x"] });

    const updated = await fingerprintDB.get(stored.id);
    expect(updated).toMatchObject({ label: "renamed", tags: ["x"], id: stored.id, createdAt: originalCreatedAt });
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

    await fingerprintDB.save({ ...baseFp, label: "first" });
    await new Promise((r) => setTimeout(r, 5));
    const second = await fingerprintDB.save({ ...baseFp, label: "second" });

    expect((await fingerprintDB.getLatest())?.id).toBe(second.id);
  });

  it("getByTag filters via the multiEntry index", async () => {
    await fingerprintDB.save({ ...baseFp, tags: ["academic"] });
    await new Promise((r) => setTimeout(r, 5));
    await fingerprintDB.save({ ...baseFp, tags: ["academic", "personal"], label: "other" });

    const academic = await fingerprintDB.getByTag("academic");
    expect(academic).toHaveLength(2);
    expect(academic.every((f) => f.tags.includes("academic"))).toBe(true);
    expect(await fingerprintDB.getByTag("personal")).toHaveLength(1);
    expect(await fingerprintDB.getByTag("nope")).toEqual([]);
  });

  it("getStats returns empty stats when there are no fingerprints", async () => {
    expect(await fingerprintDB.getStats()).toEqual({ total: 0, languages: {}, avgSentenceLength: 0 });
  });

  it("getStats aggregates languages and average sentence length", async () => {
    await fingerprintDB.save({ ...baseFp, language: "fr", fingerprint: { ...baseFp.fingerprint, sentenceLength: 10 } });
    await fingerprintDB.save({ ...baseFp, language: "en", label: "en", fingerprint: { ...baseFp.fingerprint, sentenceLength: 20 } });

    const stats = await fingerprintDB.getStats();
    expect(stats).toEqual({ total: 2, languages: { fr: 1, en: 1 }, avgSentenceLength: 15 });
  });

  it("swallows IndexedDB errors in single-record methods", async () => {
    vi.spyOn(fingerprintDB, "open").mockRejectedValue(new Error("boom"));
    await expect(fingerprintDB.update("id", { label: "x" })).resolves.toBeUndefined();
    await expect(fingerprintDB.get("id")).resolves.toBeUndefined();
    await expect(fingerprintDB.getAll()).resolves.toEqual([]);
    await expect(fingerprintDB.delete("id")).resolves.toBeUndefined();
    await expect(fingerprintDB.clear()).resolves.toBeUndefined();
    await expect(fingerprintDB.getByTag("t")).resolves.toEqual([]);
  });

  it("swallows IndexedDB errors in aggregate methods", async () => {
    vi.spyOn(fingerprintDB, "getAll").mockRejectedValue(new Error("boom"));
    await expect(fingerprintDB.getLatest()).resolves.toBeUndefined();
    await expect(fingerprintDB.getStats()).resolves.toEqual({ total: 0, languages: {}, avgSentenceLength: 0 });
  });
});
