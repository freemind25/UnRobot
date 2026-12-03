/**
 * Lectures typées des données de modules.
 *
 * `ModuleDataRecord` mélange nombres, textes et booléens : ces accesseurs
 * vérifient le type à la frontière, ce qui évite un `as` côté appelant.
 */
import { describe, it, expect } from "vitest";
import { moduleNumber, moduleText, type ModuleDataRecord } from "../AnalysisModule";

const DATA = new Map<string, ModuleDataRecord | undefined>([
  ["burstiness", { avgLength: 12.5, fingerprint: "abc", flagged: true }],
  ["depth", { digitCount: 3 }],
  ["sans-donnees", undefined],
]);

describe("moduleNumber", () => {
  it("lit un champ numérique", () => {
    expect(moduleNumber(DATA, "burstiness", "avgLength")).toBe(12.5);
    expect(moduleNumber(DATA, "depth", "digitCount")).toBe(3);
  });

  it("vaut 0 quand le module, le champ ou le type manque", () => {
    expect(moduleNumber(DATA, "inconnu", "avgLength")).toBe(0);
    expect(moduleNumber(DATA, "sans-donnees", "avgLength")).toBe(0);
    expect(moduleNumber(DATA, "burstiness", "fingerprint")).toBe(0);
    expect(moduleNumber(DATA, "burstiness", "flagged")).toBe(0);
  });
});

describe("moduleText", () => {
  it("lit un champ textuel", () => {
    expect(moduleText(DATA, "burstiness", "fingerprint")).toBe("abc");
  });

  it("retombe sur le défaut quand le module, le champ ou le type manque", () => {
    expect(moduleText(DATA, "inconnu", "fingerprint")).toBe("");
    expect(moduleText(DATA, "sans-donnees", "fingerprint")).toBe("");
    expect(moduleText(DATA, "depth", "digitCount")).toBe("");
    expect(moduleText(DATA, "inconnu", "fingerprint", "{}")).toBe("{}");
  });
});
