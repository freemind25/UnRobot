/**
 * Tests unitaires pour modClauseRotation
 *
 * Couvre :
 * 1. Métadonnées du module et intégration au registre
 * 2. Scoring (base neutre, rotations, pénalité patterns IA)
 * 3. Détection et rotation des connecteurs (ponctuation préservée)
 * 4. Utilitaire rotateConnectors (rotation optionnelle, casse, alternative naturelle)
 * 5. Déterminisme et forme des données
 */
import { describe, it, expect } from "vitest";
import { clauseRotationModule, rotateConnectors } from "../modClauseRotation";
import type { AnalysisContext } from "../AnalysisModule";
import { splitSentences } from "../utils";
import {
  AI_PHRASE_PATTERNS,
  FR_AI_PHRASE_ALTERNATIVES,
  ROTATABLE_CONNECTORS,
} from "../textDiversification";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

// 14 mots, > 8 : la rotation s'applique. « en outre » → « de plus », première
// alternative naturelle qui n'est pas elle-même comptée comme pattern IA.
const LONG_WITH_OUTRE =
  "En outre cette méthode est vraiment très efficace pour analyser de longs textes complexes";
const LONG_ROTATED =
  "de plus cette méthode est vraiment très efficace pour analyser de longs textes complexes";

describe("modClauseRotation", () => {
  /* ═══════════════════════════════════════════════════════════════════
     1. Métadonnées et intégration
     ═══════════════════════════════════════════════════════════════════ */

  it("expose les métadonnées attendues", () => {
    expect(clauseRotationModule.id).toBe("clauseRotation");
    expect(clauseRotationModule.label).toBe("Rotation des clauses");
    expect(clauseRotationModule.weight).toBe(0.02);
  });

  it("est exécutable via runModule('clauseRotation')", async () => {
    const { runModule } = await import("../analysisRegistry");
    const r = runModule("clauseRotation", LONG_WITH_OUTRE, buildCtx(LONG_WITH_OUTRE));
    expect(r).not.toBeNull();
    expect(r!.data).toHaveProperty("rotationCount");
  });

  it("est enregistré dans analysisModules", async () => {
    const { analysisModules } = await import("../analysisRegistry");
    const ids = analysisModules.map((m: { id: string }) => m.id);
    expect(ids).toContain("clauseRotation");
  });

  /* ═══════════════════════════════════════════════════════════════════
     2. Scoring
     ═══════════════════════════════════════════════════════════════════ */

  it("score neutre (50) sans connecteur ni pattern IA", () => {
    const text = "Un texte neutre sans marqueur rotatif particulier mais suffisamment long pour être pris en compte";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.score).toBe(50);
    expect(r.data?.rotationCount).toBe(0);
    expect(r.data?.aiPatternHits).toBe(0);
  });

  it("pénalise les patterns IA sans rotation (+50 -2)", () => {
    // 4 mots : pas de rotation, mais "en outre" compte comme pattern IA.
    const text = "En outre le test";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.rotationCount).toBe(0);
    expect(r.data?.aiPatternHits).toBe(1);
    expect(r.score).toBe(48);
  });

  it("récompense une rotation (+50 +3 -2)", () => {
    const r = clauseRotationModule.execute(LONG_WITH_OUTRE, buildCtx(LONG_WITH_OUTRE));
    expect(r.data?.rotationCount).toBe(1);
    expect(r.data?.aiPatternHits).toBe(1);
    expect(r.score).toBe(51);
  });

  it("pivote vers l'alternative naturelle du connecteur", () => {
    const text =
      "En effet cette méthode est vraiment très efficace pour analyser de longs textes complexes";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.rotationCount).toBe(1);
    expect(r.data?.aiPatternHits).toBe(0);
    expect(r.data?.transformedText).toBe(
      "effectivement cette méthode est vraiment très efficace pour analyser de longs textes complexes",
    );
    expect(r.score).toBe(53);
  });

  it("score toujours dans [0, 100]", () => {
    const texts = [
      "",
      "Court.",
      LONG_WITH_OUTRE,
      `${LONG_WITH_OUTRE}. ${LONG_WITH_OUTRE}. ${LONG_WITH_OUTRE}`,
      "Par conséquent cette approche permet de réduire les coûts de manière significative et durable pour toute l'organisation",
    ];
    for (const text of texts) {
      const r = clauseRotationModule.execute(text, buildCtx(text));
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });

  /* ═══════════════════════════════════════════════════════════════════
     3. Détection et rotation dans execute
     ═══════════════════════════════════════════════════════════════════ */

  it("ne pivote pas une phrase de 8 mots ou moins", () => {
    const text = "En outre le test"; // 4 mots
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.rotationCount).toBe(0);
    expect(r.data?.transformedText).toBe(text);
  });

  it("ne pivote pas une phrase longue sans connecteur rotatif", () => {
    const text = "Ce second passage ne contient aucun connecteur rotatif particulier mais reste assez long";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.rotationCount).toBe(0);
    expect(r.data?.transformedText).toBe(text);
  });

  it("traite plusieurs phrases indépendamment en conservant la ponctuation", () => {
    const text = `${LONG_WITH_OUTRE}. Ce second passage ne contient aucun connecteur rotatif particulier mais reste assez long pour être analysé sans problème`;
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.rotationCount).toBe(1);
    expect(r.data?.originalSentenceCount).toBe(2);
    expect(r.data?.transformedSentenceCount).toBe(2);
    expect(r.data?.transformedText).toBe(
      "de plus cette méthode est vraiment très efficace pour analyser de longs textes complexes. " +
        "Ce second passage ne contient aucun connecteur rotatif particulier mais reste assez long pour être analysé sans problème",
    );
  });

  it("conserve la ponctuation finale dans transformedText", () => {
    const text =
      "En outre cette méthode est vraiment très efficace pour analyser de longs textes complexes. Il continue!";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    expect(r.data?.transformedText).toBe(
      "de plus cette méthode est vraiment très efficace pour analyser de longs textes complexes. Il continue!",
    );
  });

  it("compte les hits de patterns IA multiples", () => {
    const text =
      "En outre cette approche permet de noter que par conséquent donc il convient de noter que le résultat est là";
    const r = clauseRotationModule.execute(text, buildCtx(text));
    // "en outre", "cette approche permet", "il convient de noter" → 3 hits.
    expect(r.data?.aiPatternHits).toBe(3);
  });

  it("expose tous les champs de data attendus", () => {
    const r = clauseRotationModule.execute(LONG_WITH_OUTRE, buildCtx(LONG_WITH_OUTRE));
    expect(r.data).toHaveProperty("rotationCount");
    expect(r.data).toHaveProperty("aiPatternHits");
    expect(r.data).toHaveProperty("originalSentenceCount");
    expect(r.data).toHaveProperty("transformedSentenceCount");
    expect(r.data).toHaveProperty("transformedText");
  });

  it("est déterministe", () => {
    const ctx = buildCtx(LONG_WITH_OUTRE);
    const r1 = clauseRotationModule.execute(LONG_WITH_OUTRE, ctx);
    const r2 = clauseRotationModule.execute(LONG_WITH_OUTRE, ctx);
    expect(r1.score).toBe(r2.score);
    expect(r1.data).toEqual(r2.data);
  });

  /* ═══════════════════════════════════════════════════════════════════
     4. Utilitaire rotateConnectors
     ═══════════════════════════════════════════════════════════════════ */

  it("retourne le texte inchangé sans connecteur", () => {
    const r = rotateConnectors("Bonjour tout le monde");
    expect(r).toEqual({
      transformedText: "Bonjour tout le monde",
      rotationsApplied: 0,
      connectorsFound: [],
    });
  });

  it("détecte un connecteur sans le remplacer par défaut", () => {
    const r = rotateConnectors(LONG_WITH_OUTRE);
    expect(r.rotationsApplied).toBe(0);
    expect(r.connectorsFound).toEqual(["en outre"]);
    expect(r.transformedText).toBe(LONG_WITH_OUTRE);
  });

  it("applique la rotation avec rotateAll", () => {
    const r = rotateConnectors(LONG_WITH_OUTRE, { rotateAll: true });
    expect(r.rotationsApplied).toBe(1);
    expect(r.connectorsFound).toEqual(["en outre"]);
    expect(r.transformedText).toBe(LONG_ROTATED);
  });

  it("pivote plusieurs phrases et conserve l'ordre des connecteurs trouvés", () => {
    const text = `${LONG_WITH_OUTRE}. Par conséquent ce second passage propose une conclusion assez longue pour être conservée`;
    const r = rotateConnectors(text, { rotateAll: true });
    expect(r.rotationsApplied).toBe(2);
    expect(r.connectorsFound).toEqual(["en outre", "par conséquent"]);
    expect(r.transformedText).toBe(
      "de plus cette méthode est vraiment très efficace pour analyser de longs textes complexes. " +
        "donc ce second passage propose une conclusion assez longue pour être conservée",
    );
  });

  it("conserve la ponctuation finale sans rotation", () => {
    const text = "Ce second passage ne contient aucun connecteur rotatif particulier mais reste assez long. Il continue!";
    const r = rotateConnectors(text);
    expect(r.rotationsApplied).toBe(0);
    expect(r.transformedText).toBe(text);
  });

  it("détecte les connecteurs sans tenir compte de la casse", () => {
    const text = "EN OUTRE cette méthode est vraiment très efficace pour analyser de longs textes complexes";
    const r = rotateConnectors(text, { rotateAll: true });
    expect(r.connectorsFound).toEqual(["en outre"]);
    expect(r.rotationsApplied).toBe(1);
    expect(r.transformedText.startsWith("de plus ")).toBe(true);
  });

  it("détecte un connecteur composé", () => {
    const text =
      "Il convient de noter que cette méthode est vraiment très efficace pour analyser de longs textes";
    const r = rotateConnectors(text);
    expect(r.connectorsFound).toEqual(["il convient de noter que"]);
    expect(r.rotationsApplied).toBe(0);
  });

  it("écarte une alternative elle-même comptée comme pattern IA", () => {
    // « de plus » a pour premières alternatives « en outre », qui reste un
    // pattern IA : la rotation doit passer à « par ailleurs ».
    const text =
      "De plus cette méthode est vraiment très efficace pour analyser de longs textes complexes";
    const r = rotateConnectors(text, { rotateAll: true });
    expect(r.connectorsFound).toEqual(["de plus"]);
    expect(r.transformedText.startsWith("par ailleurs ")).toBe(true);
  });

  it("ne réintroduit pas le pattern IA qu'elle pénalise", () => {
    const r = rotateConnectors(LONG_WITH_OUTRE, { rotateAll: true });
    expect(r.transformedText).not.toBe(LONG_WITH_OUTRE);
    for (const pattern of AI_PHRASE_PATTERNS) {
      expect(r.transformedText).not.toMatch(new RegExp(pattern.source, "i"));
    }
  });

  it("chaque connecteur rotatif a une alternative non comptée comme pattern IA", () => {
    // Invariant qui rend inutile tout repli quand aucune alternative ne
    // convient : la table doit toujours en proposer une. Le vérifier ici fait
    // échouer la suite si une alternative est ajoutée en tête du mauvais type.
    for (const connector of ROTATABLE_CONNECTORS) {
      const natural = FR_AI_PHRASE_ALTERNATIVES[connector].filter((alternative) =>
        AI_PHRASE_PATTERNS.every((pattern) => !new RegExp(pattern.source, "i").test(alternative)),
      );
      expect(natural.length, connector).toBeGreaterThan(0);
    }
  });
});
