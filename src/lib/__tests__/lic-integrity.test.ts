/**
 * Sprint 7 — Tests d'intégrité du LIC et cas limites.
 */
import { describe, it, expect } from "vitest";
import { knowledge } from "../knowledge/registry";
import { detectHumanization } from "../humanizationDetector";
import { analyzeText } from "../textAnalysis";
import { runModule, type AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

/* ── LIC Integrity ───────────────────────────────────────────── */

describe("LIC: métriques", () => {
  const allMetrics = knowledge.allMetrics();

  it("30 métriques sont enregistrées", () => {
    expect(Object.keys(allMetrics)).toHaveLength(30);
  });

  it("toutes les métriques composites ont un poids > 0", () => {
    const composites = knowledge.compositeWeights();
    for (const [id, w] of Object.entries(composites)) {
      expect(w, `${id}: poids composite doit être > 0`).toBeGreaterThan(0);
    }
  });

  it("somme des poids composites ≈ 1.0 (±0.05)", () => {
    const composites = knowledge.compositeWeights();
    const total = Object.values(composites).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1.0, 1);
  });

  it("toutes les métriques référencées dans le registre existent dans le LIC", () => {
    const compositeIds = Object.keys(knowledge.compositeWeights());
    const metricIds = Object.keys(allMetrics);
    for (const id of compositeIds) {
      expect(metricIds, `Métrique "${id}" dans compositeWeights mais pas dans metrics`).toContain(id);
    }
  });
});

describe("LIC: registre humanization", () => {
  const h = knowledge.humanization();

  it("minTextLength est positif", () => {
    expect(h.minTextLength).toBeGreaterThan(0);
  });

  it("11 sous-scores sont configurés", () => {
    expect(Object.keys(h.scores)).toHaveLength(11);
  });

  it("5 règles de classification sont définies", () => {
    expect(h.classificationRules).toHaveLength(5);
  });

  it("poids de vraisemblance sont positifs et somment ≤ 1", () => {
    const posSum = Object.values(h.likelihood.positiveWeights).reduce((a, b) => a + b, 0);
    const negSum = Object.values(h.likelihood.negativeWeights).reduce((a, b) => a + b, 0);
    expect(posSum).toBeGreaterThan(0);
    expect(negSum).toBeGreaterThan(0);
    expect(posSum).toBeLessThanOrEqual(1);
    expect(negSum).toBeLessThanOrEqual(1);
  });

  it("listes de mots ne sont pas vides", () => {
    expect(h.lists.humanizerConnectors.length).toBeGreaterThan(0);
    expect(h.lists.aiPhrases.length).toBeGreaterThan(0);
    expect(h.lists.formalMarkers.length).toBeGreaterThan(0);
    expect(h.lists.informalMarkers.length).toBeGreaterThan(0);
    expect(h.lists.approximations.length).toBeGreaterThan(0);
    expect(h.lists.temporalMarkers.length).toBeGreaterThan(0);
    expect(h.lists.paraphraseSignals.length).toBeGreaterThan(0);
    expect(h.lists.structureConnectors.length).toBeGreaterThan(0);
  });
});

describe("LIC: evidence", () => {
  it("règles de détails existent pour les métriques composites", () => {
    const compositeIds = Object.keys(knowledge.compositeWeights());
    let rulesFound = 0;
    for (const id of compositeIds) {
      if (knowledge.details(id).length > 0) rulesFound++;
    }
    // Au moins 5 métriques composites doivent avoir des règles de détail
    expect(rulesFound).toBeGreaterThanOrEqual(5);
  });

  it("checklist contient des règles", () => {
    expect(knowledge.checklist().length).toBeGreaterThan(0);
  });

  it("config SUCKS a 5 dimensions", () => {
    const sucks = knowledge.global().sucks;
    expect(Object.keys(sucks)).toHaveLength(5);
    expect(sucks.specific).toBeDefined();
    expect(sucks.unique).toBeDefined();
    expect(sucks.clear).toBeDefined();
    expect(sucks.simple).toBeDefined();
    expect(sucks.sticky).toBeDefined();
  });
});

/* ── Cas limites ─────────────────────────────────────────────── */

describe("cas limites: textAnalysis", () => {
  it("texte vide → score 0, classification human", () => {
    const r = analyzeText("");
    expect(r.score).toBe(0);
    expect(r.classification).toBe("human");
  });

  it("texte 1 mot → score 0", () => {
    const r = analyzeText("Bonjour");
    expect(r.score).toBe(0);
  });

  it("texte exactement au seuil (50 chars) → analyse", () => {
    const text = "a".repeat(50);
    const r = analyzeText(text);
    expect(r.checklist.length).toBeGreaterThan(0);
  });

  it("texte 49 chars → score 0 (sous seuil)", () => {
    const text = "a".repeat(49);
    const r = analyzeText(text);
    expect(r.score).toBe(0);
    expect(r.checklist.length).toBe(0);
  });

  it("détails contiennent des catégories valides", () => {
    const r = analyzeText(
      "Il est important de noter que cette approche est cruciale. " +
      "En effet, il convient de souligner l'importance de cette démarche. " +
      "Par ailleurs, les résultats sont remarquables et significatifs."
    );
    for (const d of r.details) {
      expect(d.category).toBeTruthy();
      expect(d.issue).toBeTruthy();
      expect(["low", "medium", "high"]).toContain(d.severity);
    }
  });
});

/* ── Humanization Detection ──────────────────────────────────── */

describe("humanization: cas limites", () => {
  it("texte trop court → classification human, probabilité 0", () => {
    const r = detectHumanization("court texte", 50);
    expect(r.classification).toBe("human");
    expect(r.humanizationProbability).toBe(0);
  });

  it("texte vide → classification human", () => {
    const r = detectHumanization("", 50);
    expect(r.classification).toBe("human");
    expect(r.humanizationProbability).toBe(0);
  });

  it("tous les sous-scores sont dans [0, 100]", () => {
    const r = detectHumanization(
      "Ceci est un texte suffisamment long pour déclencher l'analyse d'humanisation. " +
      "Il contient plusieurs phrases pour que chaque sous-score puisse être calculé. " +
      "On ajoute encore du contenu pour être au-dessus du seuil de 100 caractères.",
      50
    );
    const scores = [
      r.syntacticVariationScore, r.lexicalDiversityScore, r.sentenceRhythmScore,
      r.paragraphVarianceScore, r.aiPhraseDensity, r.connectorOveruseScore,
      r.semanticPreservationScore, r.toneVariationScore, r.personalMarkerScore,
      r.humanNuanceScore, r.structureRandomnessScore, r.humanizationLikelihood,
    ];
    for (const s of scores) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});

/* ── Modules : score dans [0, 100] ───────────────────────────── */

describe("modules: plages de score", () => {
  const text = "Première phrase. Deuxième phrase un peu plus longue ici. " +
    "Troisième phrase encore plus longue pour tester. " +
    "Quatrième phrase courte. Cinquième phrase avec un mot important et crucial dedans.";

  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map(s => s.trim().split(/\s+/).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  const uniqueWords = new Set(words);
  const ctx: AnalysisContext = { sentences, words, sentenceLengths, wordFreq, uniqueWords, textLength: text.length };

  const moduleIds = [
    "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
    "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
    "perfection", "voice", "perplexity", "depth", "structure",
    "personalization", "paraphrase", "style",
    "questionAvoidance", "orthographicPerfection",
  ];

  for (const id of moduleIds) {
    it(`module "${id}" retourne un score dans [0, 100]`, () => {
      const result = runModule(id, text, ctx);
      expect(result).not.toBeNull();
      expect(result!.score).toBeGreaterThanOrEqual(0);
      expect(result!.score).toBeLessThanOrEqual(100);
    });
  }
});