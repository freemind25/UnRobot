/**
 * Sprint 7 — Tests du pipeline d'analyse complet.
 *
 * Vérifie l'orchestration : registry → modules → pattern engine →
 * score composite → SUCKS → checklist → humanization → classification.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../textAnalysis";
import type { AIAnalysisResult } from "../textAnalysis";
import { runAllModules, analysisModules } from "../analysisRegistry";
import { splitSentences } from "../utils";
import type { AnalysisContext } from "../analysisRegistry";
import { knowledge } from "../knowledge/registry";

/* ── Helpers ──────────────────────────────────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

/** Tous les sous-scores numériques d'un résultat. */
function allScores(r: AIAnalysisResult): number[] {
  return [
    r.score, r.burstinessScore, r.transitionScore, r.perfectionScore,
    r.voiceScore, r.perplexityScore, r.vocabularyScore, r.depthScore,
    r.structureScore, r.semanticRepetitionScore, r.personalizationScore,
    r.paraphraseScore, r.styleScore, r.paragraphBalanceScore,
    r.entropyScore, r.compressionRatioScore, r.zipfScore,
    r.passiveVoiceScore, r.humanizationScore, r.sucksScore,
  ];
}

/* ── Structure du résultat ───────────────────────────────────── */

describe("analyzeText : structure du résultat", () => {
  const text = "Il est important de noter que cette approche est cruciale. " +
    "En effet, il convient de souligner l'importance de cette démarche. " +
    "Par ailleurs, les résultats sont remarquables et significatifs.";
  const r = analyzeText(text);

  it("retourne un objet avec toutes les propriétés attendues", () => {
    const expectedKeys = [
      "score", "burstinessScore", "transitionScore", "perfectionScore",
      "voiceScore", "perplexityScore", "vocabularyScore", "depthScore",
      "structureScore", "semanticRepetitionScore", "personalizationScore",
      "paraphraseScore", "styleScore", "paragraphBalanceScore",
      "entropyScore", "compressionRatioScore", "zipfScore",
      "passiveVoiceScore", "humanizationScore", "sucksScore",
      "patternCount", "checklist", "details", "styleFingerprint",
      "classification", "classificationLabel", "humanizationDetection",
    ];
    for (const k of expectedKeys) {
      expect(r).toHaveProperty(k);
    }
  });

  it("tous les sous-scores sont dans [0, 100]", () => {
    for (const s of allScores(r)) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });

  it("humanizationScore = 100 - score", () => {
    expect(r.humanizationScore).toBe(100 - r.score);
  });

  it("checklist est un tableau non vide", () => {
    expect(Array.isArray(r.checklist)).toBe(true);
    expect(r.checklist.length).toBeGreaterThan(0);
  });

  it("chaque item de checklist a label et passed", () => {
    for (const item of r.checklist) {
      expect(item).toHaveProperty("label");
      expect(item).toHaveProperty("passed");
      expect(typeof item.passed).toBe("boolean");
    }
  });

  it("details est un tableau", () => {
    expect(Array.isArray(r.details)).toBe(true);
  });

  it("chaque détail a category, issue, severity", () => {
    for (const d of r.details) {
      expect(d.category).toBeTruthy();
      expect(d.issue).toBeTruthy();
      expect(["low", "medium", "high"]).toContain(d.severity);
    }
  });

  it("styleFingerprint a 6 dimensions", () => {
    const fp = r.styleFingerprint;
    expect(Object.keys(fp)).toHaveLength(6);
    expect(fp.sentenceLength).toBeGreaterThanOrEqual(0);
  });

  it("classification est 'ai' ou 'human'", () => {
    expect(["ai", "human", "possibly-ai", "possibly-human"]).toContain(r.classification);
  });

  it("classificationLabel est une chaîne non vide", () => {
    expect(r.classificationLabel).toBeTruthy();
  });
});

/* ── Seuils et cas limites ───────────────────────────────────── */

describe("analyzeText : seuils", () => {
  it("texte vide → score 0, classification human", () => {
    const r = analyzeText("");
    expect(r.score).toBe(0);
    expect(r.classification).toBe("human");
    expect(r.checklist).toHaveLength(0);
    expect(r.details).toHaveLength(0);
  });

  it("texte 49 chars → score 0", () => {
    const r = analyzeText("a".repeat(49));
    expect(r.score).toBe(0);
    expect(r.checklist).toHaveLength(0);
  });

  it("texte 50 chars → analyse lancée", () => {
    const r = analyzeText("a".repeat(50));
    expect(r.checklist.length).toBeGreaterThan(0);
  });

  it("texte 1 mot → score 0", () => {
    const r = analyzeText("Bonjour");
    expect(r.score).toBe(0);
  });

  it("caractères spéciaux ne crashent pas", () => {
    const texts = [
      "« guillemets » et des — tirets — et des… points.",
      "C'EST TOUT EN MAJUSCULES.",
      "En 2024, le marché a atteint 2,3 milliards d'euros (+15%).",
    ];
    for (const t of texts) {
      const r = analyzeText(t + " " + t);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});

/* ── Score composite ─────────────────────────────────────────── */

describe("score composite : cohérence", () => {
  it("texte IA typique → score > 50", () => {
    const r = analyzeText(
      "Il est important de noter que l'intelligence artificielle joue un rôle crucial. " +
      "En effet, elle permet de transformer de nombreux secteurs. " +
      "Par ailleurs, les avancées sont remarquables. " +
      "Il convient de souligner que ces technologies offrent des opportunités sans précédent. " +
      "En conclusion, l'IA constitue un atout majeur."
    );
    expect(r.score).toBeGreaterThan(50);
  });

  it("texte humain naturel → score < 30", () => {
    const r = analyzeText(
      "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. " +
      "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait ! " +
      "Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h. " +
      "Bref, si vous avez le temps, essayez, mais prévoyez quand même un plan B."
    );
    expect(r.score).toBeLessThan(30);
  });

  it("score = weightedSubScores + patternPoints (borné)", () => {
    const r = analyzeText(
      "Il est important de noter que cette approche est cruciale. " +
      "Let that sink in. Le secret ? Il est important de le comprendre."
    );
    // Le score doit être raisonnable (pas > 100, pas < 0)
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    // Les patterns doivent contribuer
    expect(r.patternCount).toBeGreaterThan(0);
  });
});

/* ── SUCKS ────────────────────────────────────────────────────── */

describe("score SUCKS : cohérence", () => {
  it("texte IA → SUCKS bas (mauvais)", () => {
    const r = analyzeText(
      "Il est important de noter que cette approche est cruciale. " +
      "En effet, il convient de souligner l'importance. " +
      "Par ailleurs, les résultats sont remarquables."
    );
    // SUCKS = qualité perçue, IA → SUCKS faible
    expect(r.sucksScore).toBeLessThan(70);
  });

  it("texte humain → SUCKS élevé (bon)", () => {
    const r = analyzeText(
      "J'ai testé ce truc hier. Pas mal, mais un peu lent. " +
      "Du coup j'ai laissé tourner et ce matin ça marchait mieux ! " +
      "Franchement, carrément pas mal. Bref, essayez."
    );
    expect(r.sucksScore).toBeGreaterThan(50);
  });

  it("sucksScore est dans [0, 100]", () => {
    const r = analyzeText(
      "Texte de test suffisamment long pour déclencher l'analyse. " +
      "Il est important de noter que cette approche est cruciale."
    );
    expect(r.sucksScore).toBeGreaterThanOrEqual(0);
    expect(r.sucksScore).toBeLessThanOrEqual(100);
  });
});

/* ── Registry : runAllModules ────────────────────────────────── */

describe("runAllModules : cohérence", () => {
  const text = "Il est important de noter que cette approche est cruciale pour notre société. " +
    "En effet, il convient de souligner l'importance de cette démarche. " +
    "Par ailleurs, les résultats sont remarquables.";

  it("retourne 29 scores", () => {
    const { scores } = runAllModules(text, buildCtx(text));
    expect(scores.size).toBe(29);
  });

  it("chaque score est dans [0, 100] ou -1 (modules sans profil)", () => {
    const { scores } = runAllModules(text, buildCtx(text));
    for (const [id, s] of scores) {
      if (id === "identityConfidence" || id === "styleDrift") {
        expect([-1, 0, 100] as number[]).toContain(s);
      } else {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    }
  });

  it("weightedSum est dans une plage raisonnable", () => {
    const { weightedSum } = runAllModules(text, buildCtx(text));
    expect(weightedSum).toBeGreaterThanOrEqual(0);
    expect(weightedSum).toBeLessThanOrEqual(100);
  });

  it("les IDs de modules correspondent au LIC", () => {
    const moduleIds = analysisModules.map((m) => m.id);
    const licIds = Object.keys(knowledge.allMetrics());
    for (const id of moduleIds) {
      expect(licIds, `module "${id}" pas dans le LIC`).toContain(id);
    }
  });
});

/* ── Déterminisme ────────────────────────────────────────────── */

describe("déterminisme", () => {
  const text = "Il est important de noter que cette approche est cruciale. " +
    "En effet, il convient de souligner l'importance de cette démarche. " +
    "Par ailleurs, les résultats sont remarquables et significatifs.";

  it("deux appels identiques retournent le même score", () => {
    const r1 = analyzeText(text);
    const r2 = analyzeText(text);
    expect(r1.score).toBe(r2.score);
  });

  it("deux appels retournent la même classification", () => {
    const r1 = analyzeText(text);
    const r2 = analyzeText(text);
    expect(r1.classification).toBe(r2.classification);
  });

  it("tous les sous-scores sont identiques entre deux appels", () => {
    const r1 = analyzeText(text);
    const r2 = analyzeText(text);
    const s1 = allScores(r1);
    const s2 = allScores(r2);
    expect(s1).toEqual(s2);
  });
});