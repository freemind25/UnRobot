// @vitest-environment node
/**
 * Tests de la CLI (src/cli/index.ts).
 *
 * `main` lit process.argv, écrit sur stdout/stderr et sort via process.exit :
 * on remplace exit par une exception pour observer le code de sortie sans
 * arrêter le runner.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatTextResult, main, parseArgs } from "../index";

class ExitCalled extends Error {
  readonly code: number | undefined;

  constructor(code: number | undefined) {
    super(`process.exit(${code})`);
    this.code = code;
  }
}

const ORIGINAL_ARGV = [...process.argv];

let workDir: string;

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), "unrobot-cli-"));
  vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
    throw new ExitCalled(code);
  }) as never);
});

afterEach(() => {
  process.argv = [...ORIGINAL_ARGV];
  rmSync(workDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function writeText(name: string, content: string): string {
  const file = join(workDir, name);
  writeFileSync(file, content, "utf-8");
  return file;
}

describe("parseArgs", () => {
  it("lit les options et le fichier positionnel", () => {
    const flags = parseArgs(["node", "cli", "--humanize", "--forensics", "--score-only", "texte.txt"]);

    expect(flags).toEqual({
      humanize: true,
      forensics: true,
      format: "json",
      scoreOnly: true,
      help: false,
      file: "texte.txt",
    });
  });

  it("accepte --format=text et --format text", () => {
    expect(parseArgs(["node", "cli", "--format=text", "f.txt"]).format).toBe("text");
    expect(parseArgs(["node", "cli", "--format", "text", "f.txt"]).format).toBe("text");
  });

  it("refuse un format inconnu", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => parseArgs(["node", "cli", "--format=xml"])).toThrow(ExitCalled);
    expect(error).toHaveBeenCalledWith('❌ Format non reconnu : "xml". Utilisez "json" ou "text".');
  });

  it("refuse une option inconnue", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => parseArgs(["node", "cli", "--inconnue"])).toThrow(ExitCalled);
    expect(error).toHaveBeenCalledWith('❌ Option inconnue : "--inconnue"');
  });
});

describe("formatTextResult", () => {
  const analysis = {
    score: 42,
    humanizationScore: 60,
    sucksScore: 10,
    patternCount: 3,
    classificationLabel: "Mixte",
    checklist: [
      { passed: true, label: "Pas de répétition" },
      { passed: false, label: "Longueur des phrases" },
    ],
    details: Array.from({ length: 12 }, (_, index) => ({
      severity: "warning",
      issue: `Problème ${index + 1}`,
      suggestions: ["Reformuler"],
    })),
    classification: true,
    humanizationDetection: { humanizationProbability: 55, classificationLabel: "Mixte" },
    forensics: { score: 20 },
  };

  it("rend les scores, la checklist et tronque les détails", () => {
    const output = formatTextResult(analysis);

    expect(output).toContain("Score IA global     : 42/100");
    expect(output).toContain("Score d'humanisation: 60/100");
    expect(output).toContain("✅ Pas de répétition");
    expect(output).toContain("❌ Longueur des phrases");
    expect(output).toContain("── Détails (12 problème(s)) ──");
    expect(output).toContain("... et 2 autre(s) problème(s).");
    expect(output).toContain("── Détection d'humanisation ──");
    expect(output).toContain("Probabilité d'humanisation : 55/100");
    expect(output).toContain("Score forensique : 20/100");
  });

  it("ajoute le bloc d'humanisation quand il est fourni", () => {
    const output = formatTextResult(analysis, {
      scoreBefore: 70,
      scoreAfter: 40,
      modificationsCount: 5,
      passes: 2,
      mode: "naturel",
      intensity: "moderate",
      humanScoreTriColor: "orange",
      semanticFidelity: 92,
      zipPyEntropy: 61,
      wordDelta: -3,
      fiveGramBreakage: 4,
      humanizedText: "Texte humanisé.",
    });

    expect(output).toContain("═══ HUMANISATION ═══");
    expect(output).toContain("Texte avant (score)  : 70/100");
    expect(output).toContain("Variation de mots     : -3");
    expect(output).toContain("── Texte humanisé ──");
    expect(output).toContain("Texte humanisé.");
  });
});

describe("main", () => {
  const TEXT =
    "Le chat dort sur le canapé. Il rêve peut-être de la mer. La nuit tombe doucement sur le quartier.";

  it("écrit une analyse JSON et masque la forensique par défaut", async () => {
    const file = writeText("texte.txt", TEXT);
    process.argv = ["node", "cli", file];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    const output = JSON.parse(String((log.mock.calls[0] as unknown[])[0])) as Record<string, unknown>;
    expect(typeof output.score).toBe("number");
    expect(output.forensics).toBeNull();
    expect(output.forensicsScore).toBe(0);
  });

  it("conserve la forensique avec --forensics", async () => {
    const file = writeText("texte.txt", TEXT);
    process.argv = ["node", "cli", "--forensics", file];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    const output = JSON.parse(String((log.mock.calls[0] as unknown[])[0])) as Record<string, unknown>;
    expect(output.forensics).not.toBeNull();
  });

  it("n'affiche que le score avec --score-only", async () => {
    const file = writeText("texte.txt", TEXT);
    process.argv = ["node", "cli", "--score-only", file];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(typeof (log.mock.calls[0] as unknown[])[0]).toBe("number");
  });

  it("rend le rapport texte, humanisation comprise", async () => {
    const file = writeText("texte.txt", TEXT);
    process.argv = ["node", "cli", "--humanize", "--format=text", file];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    const output = String((log.mock.calls[0] as unknown[])[0]);
    expect(output).toContain("RÉSULTATS D'ANALYSE UNROBOT");
    expect(output).toContain("═══ HUMANISATION ═══");
    expect(output).toContain("── Texte humanisé ──");
  });

  it("sort en erreur si le fichier n'existe pas", async () => {
    process.argv = ["node", "cli", join(workDir, "absent.txt")];
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(main()).rejects.toThrow(ExitCalled);
    expect(String((error.mock.calls[0] as unknown[])[0])).toContain("Fichier introuvable");
  });

  it("sort en erreur si le texte est vide", async () => {
    const file = writeText("vide.txt", "   \n");
    process.argv = ["node", "cli", file];
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(main()).rejects.toThrow(ExitCalled);
    expect(String((error.mock.calls[0] as unknown[])[0])).toContain("Le texte à analyser est vide.");
  });

  it("affiche l'aide avec --help", async () => {
    process.argv = ["node", "cli", "--help"];
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await expect(main()).rejects.toThrow(ExitCalled);
    expect(String((log.mock.calls[0] as unknown[])[0])).toContain("UnRobot CLI");
  });
});
