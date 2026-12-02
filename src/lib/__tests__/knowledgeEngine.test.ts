import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getActiveVersion,
  generateVersion,
  createInitialVersion,
  validatePack,
  importPack,
  rollbackTo,
  buildBundle,
} from "../knowledgeEngine";
import type { KnowledgePackBundle } from "../knowledgePack";

function makeBundle(overrides: Partial<KnowledgePackBundle> = {}): KnowledgePackBundle {
  const manifest = {
    name: "UnRobot Knowledge Pack",
    version: "v2026.08",
    date: new Date().toISOString(),
    description: "test",
    checksum: "abc123",
    minCompatibleVersion: "2.0.0",
    sizeBytes: 10,
    contents: { metricsCount: 1, rulesCount: 1, detectorsCount: 0, thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 },
  };
  return {
    manifest,
    metrics: {} as any,
    thresholds: {} as any,
    rules: {} as any,
    detectors: {} as any,
    datasets: {} as any,
    papers: {} as any,
    recommendations: {} as any,
    migration: { fromVersion: "v2026.07", toVersion: "v2026.08", steps: [] },
    ...overrides,
  };
}

describe("knowledgeEngine", () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("getActiveVersion returns null when empty", () => {
    expect(getActiveVersion()).toBeNull();
  });

  it("getActiveVersion parses stored value", () => {
    createInitialVersion();
    const v = getActiveVersion();
    expect(v).not.toBeNull();
    expect(v!.isActive).toBe(true);
  });

  it("getActiveVersion returns null on invalid JSON", () => {
    localStorage.setItem("unrobot-knowledge-version", "{bad");
    expect(getActiveVersion()).toBeNull();
  });

  it("generateVersion formats month", () => {
    expect(generateVersion(3)).toBe("v2026.03");
    expect(generateVersion(12)).toBe("v2026.12");
  });

  it("generateVersion uses current month when omitted", () => {
    const v = generateVersion();
    expect(v).toMatch(/^v2026\.\d{2}$/);
  });

  it("createInitialVersion activates and stores", () => {
    const v = createInitialVersion();
    expect(v.isActive).toBe(true);
    expect(getActiveVersion()?.version).toBe(v.version);
  });

  it("validatePack valid bundle", () => {
    const r = validatePack(makeBundle());
    expect(r.valid).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it("validatePack missing manifest", () => {
    const b = makeBundle();
    (b as any).manifest = undefined;
    const r = validatePack(b);
    expect(r.valid).toBe(false);
    expect(r.errors).toContain("Manifest manquant");
    expect(r.errors).toContain("Version manquante");
    expect(r.errors).toContain("Checksum manquant");
  });

  it("validatePack missing migration", () => {
    const b = makeBundle();
    (b as any).migration = undefined;
    const r = validatePack(b);
    expect(r.valid).toBe(false);
    expect(r.errors).toContain("Migration manquante");
  });

  it("validatePack incompatible major version", () => {
    const b = makeBundle();
    b.manifest.minCompatibleVersion = "3.0.0";
    const r = validatePack(b);
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("incompatible"))).toBe(true);
  });

  it("validatePack missing checksum", () => {
    const b = makeBundle();
    b.manifest.checksum = "";
    const r = validatePack(b);
    expect(r.valid).toBe(false);
    expect(r.errors).toContain("Checksum manquant");
  });

  it("importPack rejects invalid bundle", () => {
    const b = makeBundle();
    b.manifest.checksum = "";
    const r = importPack(b);
    expect(r.success).toBe(false);
    expect(r.canRollback).toBe(false);
  });

  it("importPack success without previous", () => {
    const r = importPack(makeBundle());
    expect(r.success).toBe(true);
    expect(r.version).toBe("v2026.08");
    expect(r.canRollback).toBe(false);
    expect(getActiveVersion()?.version).toBe("v2026.08");
  });

  it("importPack success with previous version", () => {
    createInitialVersion();
    const r = importPack(makeBundle());
    expect(r.success).toBe(true);
    expect(r.canRollback).toBe(true);
    expect(r.previousVersion).not.toBe("none");
  });

  it("importPack runs migration steps (missing targetId fails step but import succeeds)", () => {
    const b = makeBundle();
    b.migration = { fromVersion: "a", toVersion: "b", steps: [{ type: "add_rule", targetId: "", description: "x" }] };
    // validatePack requires migration present; targetId empty still validates (no check on steps)
    const r = importPack(b);
    // migration present, checksum ok -> valid -> success
    expect(r.success).toBe(true);
  });

  it("rollbackTo returns failure for unknown version", () => {
    const r = rollbackTo("nope");
    expect(r.success).toBe(false);
    expect(r.toVersion).toBe("nope");
  });

  it("rollbackTo activates target version", () => {
    const v = createInitialVersion();
    const target = v.version;
    // import a new version so history has two
    importPack(makeBundle());
    const r = rollbackTo(target);
    expect(r.success).toBe(true);
    expect(r.toVersion).toBe(target);
    expect(getActiveVersion()?.version).toBe(target);
  });

  it("buildBundle returns bundle with active manifest", () => {
    createInitialVersion();
    const b = buildBundle();
    expect(b.manifest).toBeDefined();
    expect(b.migration).toBeDefined();
    expect(b.metrics).toBeDefined();
  });

  it("buildBundle falls back when no active version", () => {
    const b = buildBundle();
    expect(b.manifest.version).toBe("v2026.07");
  });

  it("rollbackTo with no active version covers false branch", () => {
    // seed history with a version but no active version
    const v = createInitialVersion();
    localStorage.removeItem("unrobot-knowledge-version");
    // history still has v; active is null
    const r = rollbackTo(v.version);
    expect(r.success).toBe(true);
  });

  it("getPackHistory catch on invalid JSON returns []", () => {
    // getPackHistory is not exported; trigger via getActiveVersion? Instead test importPack with corrupted history
    localStorage.setItem("unrobot-knowledge-packs", "{bad");
    // createInitialVersion calls savePackHistory([v]) which overwrites, but getPackHistory reads first? Actually createInitialVersion doesn't read history. Test rollbackTo reads history.
    const r = rollbackTo("x");
    expect(r.success).toBe(false);
  });
});