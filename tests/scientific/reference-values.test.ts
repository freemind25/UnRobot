/**
 * QAF-0-F — Test de validation des valeurs de référence.
 *
 * Vérifie que les 6 métriques discriminent bien human vs AI
 * (AI mean > human mean avec un écart significatif).
 */
import { describe, it, expect } from "vitest";
import { REFERENCE_VALUES, REGISTRY_METRICS, computeReferenceValues } from "../scientific/reference-values";
import { hasN1Corpus } from "../datasets/n1/index";

/* Skip explicite : sans N1_CORPUS_PATH, les valeurs de référence ne sont pas calculables. */
const describeN1 = describe.skipIf(!hasN1Corpus);

describeN1("QAF-0-F : Valeurs de référence (6 métriques du registre)", () => {
  it("les 6 métriques ont des valeurs de référence", () => {
    expect(REFERENCE_VALUES).toHaveLength(6);
    for (const ref of REFERENCE_VALUES) {
      expect(ref.humanMean).toBeGreaterThanOrEqual(0);
      expect(ref.aiMean).toBeGreaterThanOrEqual(0);
      expect(ref.humanN).toBeGreaterThan(0);
      expect(ref.aiN).toBeGreaterThan(0);
    }
  });

  it("chaque métrique a un ID connu du LIC", async () => {
    const { knowledge } = await import("../../src/lib/knowledge/registry");
    const licIds = Object.keys(knowledge.allMetrics());
    for (const ref of REFERENCE_VALUES) {
      expect(licIds, `métrique "${ref.metric}" pas dans le LIC`).toContain(ref.metric);
    }
  });

  it("les textes AI ont des scores plus élevés que les textes humains (discrimination)", () => {
    for (const ref of REFERENCE_VALUES) {
      // Les métriques d'IA (burstiness, transition, voice, perplexity)
      // doivent donner des scores plus élevés pour les textes AI
      if (ref.weight > 0) {
        // Pour les métriques pondérées, AI > human
        expect(ref.aiMean, `${ref.metric}: AI mean (${ref.aiMean}) devrait être > human mean (${ref.humanMean})`)
          .toBeGreaterThan(ref.humanMean);
      }
    }
  });

  it("références sont reproductibles (2 calculs identiques)", () => {
    const v1 = computeReferenceValues();
    const v2 = computeReferenceValues();
    expect(v1).toHaveLength(v2.length);
    for (let i = 0; i < v1.length; i++) {
      expect(v1[i].humanMean).toBe(v2[i].humanMean);
      expect(v1[i].aiMean).toBe(v2[i].aiMean);
    }
  });

  it("les écarts-types sont raisonnables (si mean > 0, std > 0)", () => {
    for (const ref of REFERENCE_VALUES) {
      // Si la moyenne est > 0 pour un groupe, on attend une variance non nulle
      if (ref.humanMean > 0 && ref.humanN > 5) {
        expect(ref.humanStd, `${ref.metric}: std human=${ref.humanStd} (scores identiques alors que mean=${ref.humanMean})`)
          .toBeGreaterThan(0);
      }
      if (ref.aiMean > 0 && ref.aiN > 5) {
        expect(ref.aiStd, `${ref.metric}: std ai=${ref.aiStd} (scores identiques alors que mean=${ref.aiMean})`)
          .toBeGreaterThan(0);
      }
    }
  });
});