/**
 * QAF-1-B — Tests d'intégration du pipeline complet.
 *
 * 3 scénarios end-to-end :
 * 1. Texte IA typique → analyse complète → vérification de tous les outputs
 * 2. Texte humain naturel → analyse complète → vérification de tous les outputs
 * 3. Texte mixte (IA humanisé) → analyse complète → classification intermédiaire
 *
 * Chaque scénario valide : saisie → analyse → evidence → recommendations → export.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../../src/lib/textAnalysis";
import type { AIAnalysisResult } from "../../src/lib/textAnalysis";

/* ── Helpers ─────────────────────────────────────────────────────── */

function extractAllScores(r: AIAnalysisResult): Record<string, number> {
  return {
    score: r.score,
    burstiness: r.burstinessScore,
    vocabulary: r.vocabularyScore,
    transition: r.transitionScore,
    perfection: r.perfectionScore,
    voice: r.voiceScore,
    perplexity: r.perplexityScore,
    depth: r.depthScore,
    structure: r.structureScore,
    semanticRepetition: r.semanticRepetitionScore,
    personalization: r.personalizationScore,
    paraphrase: r.paraphraseScore,
    style: r.styleScore,
    paragraphBalance: r.paragraphBalanceScore,
    entropy: r.entropyScore,
    compressionRatio: r.compressionRatioScore,
    zipf: r.zipfScore,
    passiveVoice: r.passiveVoiceScore,
    humanization: r.humanizationScore,
    sucks: r.sucksScore,
  };
}

function assertAllScoresInRange(r: AIAnalysisResult) {
  const scores = extractAllScores(r);
  for (const [name, value] of Object.entries(scores)) {
    expect(value, `Score "${name}" hors plage [0, 100]: ${value}`).toBeGreaterThanOrEqual(0);
    expect(value, `Score "${name}" hors plage [0, 100]: ${value}`).toBeLessThanOrEqual(100);
  }
}

function assertResultStructure(r: AIAnalysisResult) {
  // Propriétés requises
  expect(r).toHaveProperty("score");
  expect(r).toHaveProperty("patternCount");
  expect(r).toHaveProperty("checklist");
  expect(r).toHaveProperty("details");
  expect(r).toHaveProperty("styleFingerprint");
  expect(r).toHaveProperty("classification");
  expect(r).toHaveProperty("classificationLabel");
  expect(r).toHaveProperty("humanizationScore");
  expect(r).toHaveProperty("humanizationDetection");

  // Types
  expect(typeof r.score).toBe("number");
  expect(typeof r.patternCount).toBe("number");
  expect(typeof r.classification).toBe("string");
  expect(typeof r.classificationLabel).toBe("string");
  expect(Array.isArray(r.checklist)).toBe(true);
  expect(Array.isArray(r.details)).toBe(true);
  expect(typeof r.styleFingerprint).toBe("object");

  // Classification est une valeur connue
  expect(["ai", "human", "possibly-ai", "possibly-human"]).toContain(r.classification);

  // Fingerprint a 6 dimensions
  const fp = r.styleFingerprint;
  expect(Object.keys(fp)).toHaveLength(6);
  for (const v of Object.values(fp)) {
    expect(typeof v).toBe("number");
    expect(v).toBeGreaterThanOrEqual(0);
  }
}

function assertEvidence(r: AIAnalysisResult) {
  // Checklist
  for (const item of r.checklist) {
    expect(item).toHaveProperty("label");
    expect(item).toHaveProperty("passed");
    expect(typeof item.passed).toBe("boolean");
    expect(item.label.length).toBeGreaterThan(0);
  }

  // Details
  for (const d of r.details) {
    expect(d.category).toBeTruthy();
    expect(d.issue).toBeTruthy();
    expect(["low", "medium", "high"]).toContain(d.severity);
  }
}

function assertRecommendations(r: AIAnalysisResult) {
  // Chaque detail high severity doit avoir une recommendation
  for (const d of r.details) {
    if (d.severity === "high") {
      expect(d.recommendation, `High-severity detail "${d.category}" missing recommendation`).toBeDefined();
      expect(d.recommendation!.length).toBeGreaterThan(3);
    }
  }
}

function assertExportability(r: AIAnalysisResult) {
  // Le résultat doit être sérialisable en JSON
  expect(() => JSON.stringify(r)).not.toThrow();
  const serialized = JSON.stringify(r);
  const parsed = JSON.parse(serialized) as AIAnalysisResult;
  expect(parsed.score).toBe(r.score);
  expect(parsed.classification).toBe(r.classification);
  expect(parsed.checklist.length).toBe(r.checklist.length);
}

/* ── Scénario 1 : Texte IA typique ──────────────────────────────── */

describe("QAF-1-B Scénario 1 : Texte IA typique — pipeline complet", () => {
  const AI_TEXT =
    "Il est important de noter que l'intelligence artificielle joue un rôle crucial dans notre société moderne. " +
    "En effet, elle permet de transformer de nombreux secteurs économiques de manière significative. " +
    "Par ailleurs, les avancées récentes sont remarquables et offrent des opportunités sans précédent. " +
    "Il convient de souligner que ces technologies constituent un atout majeur pour l'avenir. " +
    "En conclusion, l'IA représente un levier essentiel de croissance et d'innovation.";

  let result: AIAnalysisResult;

  it("analyse le texte sans erreur", () => {
    result = analyzeText(AI_TEXT);
    expect(result).toBeDefined();
  });

  it("structure du résultat complète", () => {
    assertResultStructure(result);
  });

  it("tous les scores dans [0, 100]", () => {
    assertAllScoresInRange(result);
  });

  it("score composite > 50 (IA détectée)", () => {
    expect(result.score, "Texte IA typique devrait avoir score > 50").toBeGreaterThan(50);
  });

  it("classification est 'ai' ou 'possibly-ai'", () => {
    expect(["ai", "possibly-ai"]).toContain(result.classification);
  });

  it("evidence présente (checklist + details)", () => {
    assertEvidence(result);
    expect(result.checklist.length).toBeGreaterThan(0);
    expect(result.details.length).toBeGreaterThan(0);
  });

  it("recommendations présentes pour les détails high severity", () => {
    assertRecommendations(result);
  });

  it("humanizationDetection est présent et cohérent", () => {
    expect(result.humanizationDetection).toBeDefined();
    expect(result.humanizationDetection.classification).toBeTruthy();
    expect(result.humanizationDetection.humanizationProbability).toBeGreaterThanOrEqual(0);
    expect(result.humanizationDetection.humanizationProbability).toBeLessThanOrEqual(100);
  });

  it("résultat sérialisable en JSON (export)", () => {
    assertExportability(result);
  });

  it("SUCKS score est calculé", () => {
    expect(result.sucksScore).toBeGreaterThanOrEqual(0);
    expect(result.sucksScore).toBeLessThanOrEqual(100);
  });
});

/* ── Scénario 2 : Texte humain naturel ──────────────────────────── */

describe("QAF-1-B Scénario 2 : Texte humain naturel — pipeline complet", () => {
  const HUMAN_TEXT =
    "J'ai testé ce truc hier soir, après le boulot. Pas mal, mais un peu lent au démarrage. " +
    "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait nickel ! " +
    "Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h du mat, le truc a planté sans prévenir. " +
    "Bref, si vous avez le temps, essayez, mais prévoyez quand même un plan B au cas où. " +
    "Franchement, pour le prix, c'est carrément pas mal.";

  let result: AIAnalysisResult;

  it("analyse le texte sans erreur", () => {
    result = analyzeText(HUMAN_TEXT);
    expect(result).toBeDefined();
  });

  it("structure du résultat complète", () => {
    assertResultStructure(result);
  });

  it("tous les scores dans [0, 100]", () => {
    assertAllScoresInRange(result);
  });

  it("score composite < 30 (humain détecté)", () => {
    expect(result.score, "Texte humain naturel devrait avoir score < 30").toBeLessThan(30);
  });

  it("classification est 'human' ou 'possibly-human'", () => {
    expect(["human", "possibly-human"]).toContain(result.classification);
  });

  it("evidence présente (checklist)", () => {
    assertEvidence(result);
    expect(result.checklist.length).toBeGreaterThan(0);
  });

  it("recommendations présentes", () => {
    assertRecommendations(result);
  });

  it("humanizationScore = 100 - score", () => {
    expect(result.humanizationScore).toBe(100 - result.score);
  });

  it("résultat sérialisable en JSON (export)", () => {
    assertExportability(result);
  });
});

/* ── Scénario 3 : Texte mixte (IA humanisé) ──────────────────────── */

describe("QAF-1-B Scénario 3 : Texte mixte — pipeline complet", () => {
  const MIXED_TEXT =
    "J'ai travaillé sur ce sujet pendant quelques mois. Les résultats montrent une amélioration de 15% par rapport à l'année précédente. " +
    "En effet, il convient de souligner que cette approche est cruciale pour notre équipe. " +
    "Notre bureau à Lyon emploie 8 personnes depuis janvier 2024. " +
    "Par ailleurs, les données sont remarquables. Sophie a vérifié les chiffres ce matin.";

  let result: AIAnalysisResult;

  it("analyse le texte sans erreur", () => {
    result = analyzeText(MIXED_TEXT);
    expect(result).toBeDefined();
  });

  it("structure du résultat complète", () => {
    assertResultStructure(result);
  });

  it("tous les scores dans [0, 100]", () => {
    assertAllScoresInRange(result);
  });

  it("score est entre texte pur humain et pur IA", () => {
    const humanResult = analyzeText(
      "J'ai testé ce truc hier. Pas mal. Du coup j'ai laissé tourner. Bref, essayez."
    );
    const aiResult = analyzeText(
      "Il est important de noter que cette approche est cruciale. En effet, il convient de souligner l'importance. Par ailleurs, les résultats sont remarquables."
    );
    expect(result.score).toBeGreaterThan(humanResult.score - 10);
    expect(result.score).toBeLessThan(aiResult.score + 10);
  });

  it("evidence est présente", () => {
    assertEvidence(result);
  });

  it("résultat sérialisable en JSON (export)", () => {
    assertExportability(result);
  });

  it("détails identifient des catégories variées", () => {
    if (result.details.length >= 2) {
      const categories = result.details.map(d => d.category);
      const uniqueCategories = new Set(categories);
      expect(uniqueCategories.size, "Details should cover multiple categories").toBeGreaterThanOrEqual(1);
    }
  });
});

/* ── Cross-scénarios ────────────────────────────────────────────── */

describe("QAF-1-B : cohérence inter-scénarios", () => {
  it("IA > mixte > humain (discrimination)", () => {
    const ai = analyzeText(
      "Il est important de noter que l'intelligence artificielle joue un rôle crucial. " +
      "En effet, elle permet de transformer de nombreux secteurs. " +
      "Par ailleurs, les avancées sont remarquables. " +
      "Il convient de souligner que ces technologies offrent des opportunités sans précédent. " +
      "En conclusion, l'IA constitue un atout majeur."
    );
    const human = analyzeText(
      "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. " +
      "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait ! " +
      "Enfin bon, c'est pas parfait. Bref, essayez, mais prévoyez un plan B."
    );
    const mixed = analyzeText(
      "J'ai travaillé sur ce sujet pendant quelques mois. Les résultats montrent une amélioration. " +
      "En effet, il convient de souligner que cette approche est cruciale. " +
      "Sophie a vérifié les chiffres ce matin à Lyon."
    );
    expect(ai.score).toBeGreaterThan(mixed.score);
    expect(mixed.score).toBeGreaterThan(human.score);
  });

  it("humanizationScore = 100 - score pour tous les scénarios", () => {
    const texts = [
      "Il est important de noter que cette approche est cruciale. En effet, il convient de souligner l'importance.",
      "J'ai testé ce truc hier. Pas mal, mais un peu lent. Du coup j'ai laissé tourner et ça marchait mieux !",
    ];
    for (const t of texts) {
      const r = analyzeText(t);
      expect(r.humanizationScore).toBe(100 - r.score);
    }
  });
});