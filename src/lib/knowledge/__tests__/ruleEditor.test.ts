import { describe, it, expect, beforeEach } from "vitest";
import type {
  DetailRuleForm,
  ChecklistRuleForm,
  PatternRuleForm,
  PhraseForm,
} from "../lke-types";
import {
  validateDetailRule,
  validateChecklistRule,
  validatePatternRule,
  validatePhrase,
  createDetailRule,
  createChecklistRule,
  createPattern,
  createPhrase,
  testPattern,
  getMetricOptions,
  getSeverityOptions,
} from "../ruleEditor";
import { getOverlay, resetOverlay } from "../dynamicRegistry";
import { knowledge } from "../registry";

function detailForm(overrides: Partial<DetailRuleForm> = {}): DetailRuleForm {
  return {
    metricId: "burstiness",
    conditionType: "score",
    minScore: 40,
    severity: "medium",
    category: "Variation",
    issue: "Phrases trop régulières",
    maxExamples: 3,
    examplesDataKey: "",
    conditionField: "",
    highThreshold: 0,
    suggestions: "Varier les longueurs\n",
    ...overrides,
  };
}

function checklistForm(overrides: Partial<ChecklistRuleForm> = {}): ChecklistRuleForm {
  return {
    label: "Label",
    type: "score",
    patternFlag: "",
    scoreMetric: "burstiness",
    comparison: ">",
    value: 50,
    ...overrides,
  };
}

function patternForm(overrides: Partial<PatternRuleForm> = {}): PatternRuleForm {
  return {
    category: "Test",
    severity: "medium",
    points: 10,
    regex: "\\bchat\\b",
    issue: "Mot répété",
    suggestion: "Varier",
    language: "fr",
    ...overrides,
  };
}

function phraseForm(overrides: Partial<PhraseForm> = {}): PhraseForm {
  return { text: "nouveau connecteur", weight: 3, type: "connector", language: "fr", ...overrides };
}

beforeEach(() => {
  localStorage.clear();
  resetOverlay();
});

describe("ruleEditor", () => {
  describe("validateDetailRule", () => {
    it("accepts a complete form", () => {
      expect(validateDetailRule(detailForm())).toEqual({ valid: true, errors: [], warnings: [] });
    });

    it("requires a known metric", () => {
      const missing = validateDetailRule(detailForm({ metricId: "  " }));
      expect(missing.errors).toContain("L'identifiant de métrique est requis");

      const unknown = validateDetailRule(detailForm({ metricId: "nope" }));
      expect(unknown.errors).toContain('Métrique inconnue : "nope"');
    });

    it("validates the numeric fields", () => {
      const result = validateDetailRule(detailForm({
        minScore: 120,
        maxExamples: -1,
      }));
      expect(result.errors).toContain("Le seuil (minScore) doit être entre 0 et 100");
      expect(result.errors).toContain("Le nombre max d'exemples ne peut être négatif");
    });

    it("requires category, issue and condition field", () => {
      const result = validateDetailRule(detailForm({
        category: " ",
        issue: " ",
        conditionType: "dataAbove",
        conditionField: " ",
      }));
      expect(result.errors).toContain("La catégorie est requise");
      expect(result.errors).toContain("La description du problème est requise");
      expect(result.errors).toContain(
        "Le champ de condition (conditionField) est requis pour les types dataAbove/dataBelow",
      );
    });

    it("warns when the secondary threshold is below the primary one", () => {
      const result = validateDetailRule(detailForm({
        conditionType: "dataAbove",
        conditionField: "pairs",
        highThreshold: 20,
        minScore: 30,
      }));
      expect(result.valid).toBe(true);
      expect(result.warnings).toContain(
        "Le seuil secondaire (highThreshold) est <= au seuil principal",
      );
    });
  });

  describe("validateChecklistRule", () => {
    it("accepts both rule types", () => {
      expect(validateChecklistRule(checklistForm()).valid).toBe(true);
      expect(validateChecklistRule(checklistForm({ type: "pattern", patternFlag: "flag" })).valid).toBe(true);
    });

    it("requires a label", () => {
      const result = validateChecklistRule(checklistForm({ label: " " }));
      expect(result.errors).toContain("Le label est requis");
    });

    it("requires a pattern flag for pattern rules", () => {
      const result = validateChecklistRule(checklistForm({ type: "pattern", patternFlag: " " }));
      expect(result.errors).toContain('Le pattern flag est requis pour le type "pattern"');
    });

    it("validates the score metric and value", () => {
      const missing = validateChecklistRule(checklistForm({ scoreMetric: " " }));
      expect(missing.errors).toContain('La métrique est requise pour le type "score"');

      const unknown = validateChecklistRule(checklistForm({ scoreMetric: "nope" }));
      expect(unknown.errors).toContain('Métrique inconnue : "nope"');

      const outOfRange = validateChecklistRule(checklistForm({ value: 120 }));
      expect(outOfRange.errors).toContain("La valeur de seuil doit être entre 0 et 100");
    });
  });

  describe("validatePatternRule", () => {
    it("accepts a valid pattern", () => {
      expect(validatePatternRule(patternForm()).valid).toBe(true);
    });

    it("requires a valid regular expression", () => {
      const missing = validatePatternRule(patternForm({ regex: " " }));
      expect(missing.errors).toContain("L'expression régulière est requise");

      const invalid = validatePatternRule(patternForm({ regex: "(" }));
      expect(invalid.errors[0]).toMatch(/^Expression régulière invalide : /);
    });

    it("requires category, issue and valid points", () => {
      const result = validatePatternRule(patternForm({
        category: " ",
        issue: " ",
        points: 120,
      }));
      expect(result.errors).toContain("La catégorie est requise");
      expect(result.errors).toContain("La description du problème est requise");
      expect(result.errors).toContain("Les points doivent être entre 0 et 100");
    });

    it("warns about permissive and over-anchored patterns", () => {
      expect(validatePatternRule(patternForm({ regex: ".*.*" })).warnings).toContain(
        'L\'expression contient ".*.*" — vérifiez qu\'elle n\'est pas trop permissive',
      );
      expect(validatePatternRule(patternForm({ regex: "^chat$" })).warnings).toContain(
        "Le pattern est très court avec ancres — pourrait ne matcher que des phrases très spécifiques",
      );
    });
  });

  describe("validatePhrase", () => {
    it("accepts a new phrase and connector", () => {
      expect(validatePhrase(phraseForm({ type: "phrase", text: "phrase inédite" })).valid).toBe(true);
      expect(validatePhrase(phraseForm()).valid).toBe(true);
    });

    it("requires at least two characters and a valid weight", () => {
      const result = validatePhrase(phraseForm({ text: "a", weight: 9 }));
      expect(result.errors).toContain("Le texte doit contenir au moins 2 caractères");
      expect(result.errors).toContain("Le poids doit être entre 1 et 5");

      expect(validatePhrase(phraseForm({ text: " " })).errors).toContain("Le texte est requis");
    });

    it("warns about duplicates in the base lists", () => {
      const connector = validatePhrase(phraseForm({ text: "Cependant" }));
      expect(connector.warnings).toContain("Ce connecteur existe déjà dans la liste de base");

      const existingPhrase = knowledge.aiPhrases()[0].phrase;
      const phrase = validatePhrase(phraseForm({ type: "phrase", text: existingPhrase }));
      expect(phrase.warnings).toContain("Cette phrase existe déjà dans la liste de base");
    });
  });

  describe("createDetailRule", () => {
    it("returns the first validation error", () => {
      expect(createDetailRule(detailForm({ metricId: "nope" }))).toEqual({
        success: false,
        error: 'Métrique inconnue : "nope"',
      });
      expect(getOverlay().entries).toHaveLength(0);
    });

    it("adds a validated rule to the overlay", () => {
      expect(createDetailRule(detailForm())).toEqual({ success: true });
      expect(getOverlay().entries).toHaveLength(1);
      expect(getOverlay().entries[0].value).toMatchObject({
        metricId: "burstiness",
        suggestions: ["Varier les longueurs"],
      });
    });
  });

  describe("createChecklistRule", () => {
    it("creates score and pattern rules", () => {
      expect(createChecklistRule(checklistForm())).toEqual({ success: true });
      expect(createChecklistRule(checklistForm({ label: "Flag", type: "pattern", patternFlag: "flag" })))
        .toEqual({ success: true });
      expect(getOverlay().entries).toHaveLength(2);
      expect(getOverlay().entries[0].value).toMatchObject({
        scoreMetric: "burstiness",
        comparison: ">",
        value: 50,
      });
      expect(getOverlay().entries[1].value).toEqual({ label: "Flag", type: "pattern", patternFlag: "flag" });
    });

    it("rejects an invalid rule", () => {
      expect(createChecklistRule(checklistForm({ label: " " }))).toEqual({
        success: false,
        error: "Le label est requis",
      });
      expect(getOverlay().entries).toHaveLength(0);
    });
  });

  describe("createPattern", () => {
    it("prefixes English patterns and stores the regex source", () => {
      expect(createPattern(patternForm({ language: "en" }))).toEqual({ success: true });
      expect(getOverlay().entries[0].value).toMatchObject({
        category: "EN:Test",
        regex: "\\bchat\\b",
      });
    });

    it("rejects an invalid pattern", () => {
      expect(createPattern(patternForm({ regex: "(" }))).toMatchObject({ success: false });
      expect(getOverlay().entries).toHaveLength(0);
    });
  });

  describe("createPhrase", () => {
    it("adds phrases and connectors", () => {
      expect(createPhrase(phraseForm({ type: "phrase", text: "phrase inédite" }))).toEqual({ success: true });
      expect(createPhrase(phraseForm())).toEqual({ success: true });
      expect(getOverlay().entries.map(e => e.value)).toEqual([
        { phrase: "phrase inédite", weight: 3 },
        { connector: "nouveau connecteur", weight: 3 },
      ]);
    });

    it("rejects an invalid phrase", () => {
      expect(createPhrase(phraseForm({ text: " " }))).toEqual({
        success: false,
        error: "Le texte est requis",
      });
    });
  });

  describe("testPattern", () => {
    it("returns match positions", () => {
      const result = testPattern("chat", "Le chat et un autre chat.");
      expect(result.matchCount).toBe(2);
      expect(result.matches).toEqual(["chat", "chat"]);
      expect(result.matchPositions[0]).toEqual({ start: 3, end: 7, text: "chat" });
    });

    it("returns no matches for a valid non-matching pattern", () => {
      expect(testPattern("chien", "Le chat dort.")).toEqual({
        matches: [],
        matchCount: 0,
        matchPositions: [],
      });
    });

    it("returns no matches for an invalid pattern", () => {
      expect(testPattern("(", "Le chat dort.").matchCount).toBe(0);
    });

    it("caps the number of matches", () => {
      const text = Array(25).fill("chat").join(" ");
      expect(testPattern("chat", text).matchCount).toBe(20);
    });
  });

  describe("options", () => {
    it("lists metric options", () => {
      const options = getMetricOptions();
      expect(options.length).toBeGreaterThan(0);
      expect(options).toContainEqual({ id: "burstiness", label: "Variation des phrases" });
    });

    it("lists the three severity options", () => {
      expect(getSeverityOptions()).toEqual([
        { value: "low", label: "Faible" },
        { value: "medium", label: "Moyen" },
        { value: "high", label: "Élevé" },
      ]);
    });
  });
});
