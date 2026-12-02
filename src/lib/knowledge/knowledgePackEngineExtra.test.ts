import { describe, it, expect } from "vitest";
import {
  applyOverrides,
  comparePacks,
  createPack,
  exportPackAsJSON,
  getPackStats,
  importPackFromJSON,
  listAvailableModules,
  type KnowledgeModuleSelection,
  type KnowledgePack,
} from "./knowledgePackEngine";

const ALL: KnowledgeModuleSelection = {
  metrics: true,
  patterns: true,
  rules: true,
  forensics: true,
  humanization: true,
  modeWeights: true,
  domainTemplates: true,
  phrases: true,
};

const NONE: KnowledgeModuleSelection = {
  metrics: false,
  patterns: false,
  rules: false,
  forensics: false,
  humanization: false,
  modeWeights: false,
  domainTemplates: false,
  phrases: false,
};

const makePack = (overrides?: Record<string, unknown>): KnowledgePack =>
  createPack({ name: "Test pack", description: "Pack de test", modules: ALL, overrides });

describe("importPackFromJSON — validation", () => {
  it("rejects invalid JSON", () => {
    const { pack, validation } = importPackFromJSON("{oops");

    expect(pack).toBeNull();
    expect(validation.valid).toBe(false);
    expect(validation.errors[0]).toContain("JSON invalide");
  });

  it("rejects non-object payloads", () => {
    expect(importPackFromJSON("[]").validation.errors[0]).toContain("objet JSON");
    expect(importPackFromJSON("42").validation.valid).toBe(false);
  });

  it("reports every missing or malformed field", () => {
    const { validation } = importPackFromJSON(JSON.stringify({}));

    expect(validation.valid).toBe(false);
    expect(validation.errors).toEqual(
      expect.arrayContaining([
        'Champ requis manquant ou vide : "name".',
        'Champ "modules" manquant ou invalide.',
        'Champ "data" manquant ou invalide.',
      ]),
    );
  });

  it("rejects a non-boolean module flag", () => {
    const { validation } = importPackFromJSON(
      JSON.stringify({
        name: "p",
        description: "d",
        version: "1",
        checksum: "x",
        exportedAt: "now",
        data: {},
        modules: { ...NONE, metrics: "yes" },
      }),
    );

    expect(validation.errors).toContain("modules.metrics doit être un booléen.");
  });

  it("rejects an unknown domain", () => {
    const { validation } = importPackFromJSON(
      JSON.stringify({
        name: "p",
        description: "d",
        version: "1",
        checksum: "x",
        exportedAt: "now",
        data: {},
        modules: NONE,
        domain: "spatial",
      }),
    );

    expect(validation.errors.join(" ")).toContain('Domaine invalide : "spatial"');
  });

  it("detects a checksum mismatch", () => {
    const pack = createPack({
      name: "Checksum",
      description: "d",
      modules: { ...NONE, rules: true },
    });
    const tampered = JSON.parse(exportPackAsJSON(pack));
    tampered.data.details = [];

    const { validation } = importPackFromJSON(JSON.stringify(tampered));

    expect(validation.valid).toBe(false);
    expect(validation.errors[0]).toContain("Checksum invalide");
  });

  it("accepts a round-tripped pack", () => {
    const pack = makePack();
    const { pack: imported, validation } = importPackFromJSON(exportPackAsJSON(pack));

    expect(validation.valid).toBe(true);
    expect(imported.name).toBe(pack.name);
  });
});

describe("comparePacks", () => {
  const base = createPack({ name: "A", description: "d", modules: { ...NONE, rules: true } });

  it("summarises identical packs", () => {
    const diff = comparePacks(base, { ...base, name: "B" });

    expect(diff.added).toEqual([]);
    expect(diff.summary).toContain("identiques");
  });

  it("reports added, removed and modified paths", () => {
    const changed: KnowledgePack = {
      ...base,
      version: "9.9.9",
      data: { details: [], extra: true },
    };
    const diff = comparePacks(base, changed);

    expect(diff.removed).toContain("checklist");
    expect(diff.added).toContain("extra");
    expect(diff.modified.some((m) => m.path === "details")).toBe(true);
    expect(diff.summary).toContain("modification(s)");
  });

  it("reports array length changes and primitive changes", () => {
    const a: KnowledgePack = { ...base, data: { list: [1, 2], value: "x" } };
    const b: KnowledgePack = { ...base, data: { list: [1], value: 3 } };
    const diff = comparePacks(a, b);

    expect(diff.modified).toEqual(
      expect.arrayContaining([
        { path: "list", before: 2, after: 1 },
        { path: "list[1]", before: 2, after: undefined },
        { path: "value", before: "x", after: 3 },
      ]),
    );
  });
});

describe("applyOverrides", () => {
  it("applies metric weight overrides only for known numeric metrics", () => {
    const pack = makePack({ metricWeights: { burstiness: 0.3, inconnue: 0.2, structure: "x" } });
    const effective = applyOverrides(pack) as {
      metrics: Record<string, { weight: number }>;
    };

    expect(effective.metrics.burstiness.weight).toBe(0.3);
    expect(effective.metrics).not.toHaveProperty("inconnue");
  });

  it("applies the forensics threshold and generic overrides", () => {
    const pack = makePack({ forensicsThreshold: 42, custom: "valeur" });
    const effective = applyOverrides(pack) as {
      forensics: { globalThreshold: number };
      custom: string;
      metricWeights?: unknown;
    };

    expect(effective.forensics.globalThreshold).toBe(42);
    expect(effective.custom).toBe("valeur");
    expect(effective.metricWeights).toBeUndefined();
  });

  it("applies the domain template when a domain is set", () => {
    const pack = createPack({
      name: "Domaine",
      description: "d",
      domain: "academic",
      modules: { ...NONE, domainTemplates: true, modeWeights: true },
    });
    const effective = applyOverrides(pack);

    expect(effective.domainTemplate).toBeDefined();
    expect(effective.modeWeights).toBeDefined();
  });
});

describe("module catalogue", () => {
  it("lists every module with a positive item count", () => {
    const modules = listAvailableModules();

    expect(modules).toHaveLength(8);
    for (const m of modules) {
      expect(m.itemCount).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(0);
    }
  });

  it("returns aggregate stats", () => {
    const stats = getPackStats();

    expect(stats.totalMetrics).toBeGreaterThan(0);
    expect(stats.totalDomains).toBeGreaterThan(0);
  });

  it("serialises only the selected modules", () => {
    const pack = createPack({ name: "Minimal", description: "d", modules: { ...NONE, phrases: true } });

    expect(Object.keys(pack.data)).toEqual(["aiPhrases", "connectors"]);
    expect(pack.overrides).toEqual({});
  });
});
