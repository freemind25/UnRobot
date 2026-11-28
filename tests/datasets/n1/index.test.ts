/**
 * Tests du chargeur de corpus N1 (`tests/datasets/n1/index.ts`).
 *
 * Le corpus N1 n'étant pas versionné, le chargeur est vérifié sur des fixtures
 * temporaires : variable absente → skip, fichier non reconnu → ignoré, label
 * inconnu → erreur explicite, plusieurs shards → ids préfixés.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDirs: string[] = [];

function makeCorpusDir(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), "n1-loader-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), JSON.stringify(content), "utf8");
  }
  return dir;
}

/** Recharge le module avec la valeur donnée pour N1_CORPUS_PATH. */
async function loadWith(corpusPath: string | null) {
  vi.resetModules();
  vi.stubEnv("N1_CORPUS_PATH", corpusPath ?? "");
  return import("./index");
}

describe("chargeur N1", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("marque les suites skip quand N1_CORPUS_PATH est absent", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mod = await loadWith(null);

    expect(mod.N1_CORPUS_PATH).toBe("");
    expect(mod.CORPUS_N1_FULL).toHaveLength(0);
    expect(mod.hasN1Corpus).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("N1_CORPUS_PATH"));
  });

  it("ignore les fichiers qui ne sont pas des shards de corpus", async () => {
    const dir = makeCorpusDir({
      "S-001.json": [{ id: "h1", text: "Un texte humain.", label: "human" }],
      "manifest.json": { generatedAt: "2026-11-28", shards: ["S-001.json"] },
      "notes.json": [{ title: "métadonnée sans texte", url: "https://exemple.test" }],
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mod = await loadWith(dir);

    expect(mod.CORPUS_N1_FULL.map((item) => item.id)).toEqual(["h1"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("notes.json"));
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("manifest.json"));
  });

  it("refuse un label inconnu plutôt que de le deviner", async () => {
    const dir = makeCorpusDir({
      "S-005.json": { items: [{ id: "h1", text: "Un texte.", label: "humanized" }] },
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(loadWith(dir)).rejects.toThrow(/"humanized" invalide/);
  });

  it("préfixe les ids quand plusieurs shards sont chargés", async () => {
    const dir = makeCorpusDir({
      "S-001.json": [{ id: "h1", text: "Texte humain.", label: "human" }],
      "S-002.json": [{ id: "a1", text: "Texte généré.", label: "ai", domain: "presse" }],
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const mod = await loadWith(dir);

    expect(mod.CORPUS_N1_FULL.map((item) => item.id)).toEqual(["S-001/h1", "S-002/a1"]);
    expect(mod.filterByLabel(mod.CORPUS_N1_FULL, "ai")[0]?.category).toBe("presse");
  });
});
