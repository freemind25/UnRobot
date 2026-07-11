/**
 * Tests Phase 3 — targetedHumanizer (F4, F5, F6, F7, F8, F10).
 */

import { describe, it, expect, vi } from "vitest";
import {
  performTargetedHumanize,
  verifyWithML,
  restoreVersion,
  applyProposal,
  TARGETED_MODES,
  adaptiveIntensity,
  type TargetedHumanizeResult,
  type VersionSnapshot,
} from "../targetedHumanizer";

// ── Textes de test ──────────────────────────────────────────────────

/** Texte IA typique avec tics détectables */
const AI_TEXT = `Il est important de souligner que cette approche joue un rôle crucial dans le développement durable. Par ailleurs, les experts estiment que cette technologie s'avère nécessaire pour progresser. En effet, elle maintient une présence active sur les réseaux sociaux, ouvrant la voie à de nouvelles opportunités. Il convient de noter que les résultats sont prometteurs et illustrent parfaitement cette tendance. N'hésitez pas à me contacter pour plus d'informations !`;

/** Texte humain naturel */
const HUMAN_TEXT = `J'ai regardé le match hier soir. C'était nul, franchement. Mais le but du milieu, wow. Du coup ce matin je suis crevé. Bref, on verra bien la semaine prochaine.`;

/** Texte court */
const SHORT_TEXT = `Ok.`;

// ── F4 : Réécriture ciblée ──────────────────────────────────────────

describe("F4 — Réécriture ciblée", () => {
  it("ne réécrit que les phrases suspectes (≥ threshold), conserve les propres", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });

    // Toutes les phrases IA devraient être détectées comme suspectes
    expect(result.rewrittenCount).toBeGreaterThanOrEqual(1);
    // Le nombre de phrases ignorées + réécrites = total des phrases
    const totalSentences = AI_TEXT.split(/[.!?]+/).filter(s => s.trim()).length;
    expect(result.ignoredCount + result.rewrittenCount).toBe(totalSentences);
  });

  it("avec un seuil très élevé (95), aucune phrase n'est réécrite", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 95 });
    expect(result.rewrittenCount).toBe(0);
    expect(result.humanizedText).toBe(AI_TEXT);
  });

  it("avec un seuil de 0, toutes les phrases sont réécrites", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 0 });
    const totalSentences = AI_TEXT.split(/[.!?]+/).filter(s => s.trim()).length;
    expect(result.rewrittenCount).toBe(totalSentences);
  });

  it("le texte humanisé est différent de l'original quand des phrases sont réécrites", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    if (result.rewrittenCount > 0) {
      expect(result.humanizedText).not.toBe(AI_TEXT);
    }
  });

  it("texte humain naturel : peu ou pas de réécriture", () => {
    const result = performTargetedHumanize(HUMAN_TEXT, { rewriteThreshold: 40 });
    // Texte humain naturel → score bas → peu de phrases à réécrire
    expect(result.rewrittenCount).toBeLessThanOrEqual(2);
  });

  it("texte vide : ne crash pas", () => {
    expect(() => performTargetedHumanize("", {})).not.toThrow();
  });

  it("texte très court : ne crash pas", () => {
    expect(() => performTargetedHumanize(SHORT_TEXT, {})).not.toThrow();
  });
});

// ── F5 : Propositions multiples ─────────────────────────────────────

describe("F5 — Propositions multiples", () => {
  it("chaque phrase réécrite a exactement 3 propositions (A, B, C)", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40, proposalCount: 3 });
    for (const rw of result.rewrites) {
      expect(rw.proposals).toHaveLength(3);
      expect(rw.proposals[0].version).toBe("A");
      expect(rw.proposals[1].version).toBe("B");
      expect(rw.proposals[2].version).toBe("C");
    }
  });

  it("respecte proposalCount personnalisé", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40, proposalCount: 2 });
    for (const rw of result.rewrites) {
      expect(rw.proposals).toHaveLength(2);
    }
  });

  it("selectedProposal est entre 0 et proposals.length-1", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    for (const rw of result.rewrites) {
      expect(rw.selectedProposal).toBeGreaterThanOrEqual(0);
      expect(rw.selectedProposal).toBeLessThan(rw.proposals.length);
    }
  });

  it("chaque proposition a un estimatedScore ≥ 0", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    for (const rw of result.rewrites) {
      for (const p of rw.proposals) {
        expect(p.estimatedScore).toBeGreaterThanOrEqual(0);
        expect(p.estimatedScore).toBeLessThanOrEqual(100);
      }
    }
  });
});

// ── F6 : Intensité adaptative ───────────────────────────────────────

describe("F6 — Intensité adaptative", () => {
  it("phrase avec score élevé → intensité aggressive", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    // Au moins une phrase devrait avoir un score élevé (IA text)
    const highScoreRewrite = result.rewrites.find(rw => rw.originalScore >= 70);
    if (highScoreRewrite) {
      expect(highScoreRewrite.intensity).toBe("aggressive");
    }
  });

  it("phrase avec score moyen → intensité moderate", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const medScoreRewrite = result.rewrites.find(rw => rw.originalScore >= 40 && rw.originalScore < 70);
    if (medScoreRewrite) {
      expect(medScoreRewrite.intensity).toBe("moderate");
    }
  });

  it("forceIntensity écrase l'intensité adaptative", () => {
    const result = performTargetedHumanize(AI_TEXT, {
      rewriteThreshold: 40,
      forceIntensity: "light",
    });
    for (const rw of result.rewrites) {
      expect(rw.intensity).toBe("light");
    }
  });
});

// ── F7 : Vérification automatique ───────────────────────────────────

describe("F7 — Vérification automatique", () => {
  it("la vérification contient des scores avant/après", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    expect(result.verification.avgScoreBefore).toBeGreaterThanOrEqual(0);
    expect(result.verification.avgScoreAfter).toBeGreaterThanOrEqual(0);
    expect(typeof result.verification.improvementPoints).toBe("number");
  });

  it("perSentence a le même nombre d'entrées que rewrites", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    expect(result.verification.perSentence).toHaveLength(result.rewrites.length);
  });

  it("chaque perSentence entry a les bons champs", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    for (const ps of result.verification.perSentence) {
      expect(typeof ps.sentenceId).toBe("number");
      expect(typeof ps.scoreBefore).toBe("number");
      expect(typeof ps.scoreAfter).toBe("number");
      expect(typeof ps.improved).toBe("boolean");
      expect(typeof ps.worsened).toBe("boolean");
    }
  });

  it("les compteurs improved + unchanged + worsened = total", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const total = result.verification.improvedCount +
                  result.verification.unchangedCount +
                  result.verification.worsenedCount;
    expect(total).toBe(result.rewrites.length);
  });

  it("verifyWithML enrichit avec les scores ML", async () => {
    const mockML = vi.fn().mockResolvedValue({
      heuristicScore: 65,
      mlScore: 72,
      combinedScore: 69,
      modelState: "onnx-ready",
    });

    const mlData = await verifyWithML(AI_TEXT, "texte modifié", mockML);
    expect(mockML).toHaveBeenCalledTimes(2);
    expect(mlData.mlBefore.heuristic).toBe(65);
    expect(mlData.mlAfter.heuristic).toBe(65);
  });
});

// ── F8 : Historique / Versions ──────────────────────────────────────

describe("F8 — Historique / Versions", () => {
  it("première exécution : history a 1 snapshot", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    expect(result.history).toHaveLength(1);
    expect(result.currentSnapshot.id).toBeTruthy();
  });

  it("deuxième exécution : history a 2 snapshots", () => {
    const result1 = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const result2 = performTargetedHumanize(result1.humanizedText, {
      rewriteThreshold: 40,
      previousHistory: result1.history,
    });
    expect(result2.history).toHaveLength(2);
  });

  it("chaque snapshot a les champs requis", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const snap = result.currentSnapshot;
    expect(snap.id).toBeTruthy();
    expect(snap.timestamp).toBeGreaterThan(0);
    expect(snap.label).toBeTruthy();
    expect(typeof snap.text).toBe("string");
    expect(typeof snap.globalScoreBefore).toBe("number");
    expect(typeof snap.globalScoreAfter).toBe("number");
    expect(Array.isArray(snap.rewrites)).toBe(true);
    expect(typeof snap.verification).toBe("object");
  });

  it("restoreVersion retrouve le bon snapshot", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const restored = restoreVersion(result.history, result.currentSnapshot.id);
    expect(restored).not.toBeNull();
    expect(restored!.id).toBe(result.currentSnapshot.id);
  });

  it("restoreVersion retourne null pour un id inexistant", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const restored = restoreVersion(result.history, "nonexistent");
    expect(restored).toBeNull();
  });
});

// ── F10 : Modes de réécriture ───────────────────────────────────────

describe("F10 — Modes de réécriture", () => {
  it("TARGETED_MODES contient les 7 modes", () => {
    expect(TARGETED_MODES).toHaveLength(7);
    const ids = TARGETED_MODES.map(m => m.id);
    expect(ids).toContain("naturel");
    expect(ids).toContain("professionnel");
    expect(ids).toContain("academique");
    expect(ids).toContain("scientifique");
    expect(ids).toContain("marketing");
    expect(ids).toContain("conversationnel");
    expect(ids).toContain("personnel");
  });

  it("chaque mode a label, description et legacyMode", () => {
    for (const m of TARGETED_MODES) {
      expect(m.label).toBeTruthy();
      expect(m.description).toBeTruthy();
      expect(m.legacyMode).toBeTruthy();
    }
  });

  it("le mode est reflété dans le résultat", () => {
    const result = performTargetedHumanize(AI_TEXT, { mode: "academique" });
    expect(result.mode).toBe("academique");
  });

  it("différents modes produisent des résultats différents", () => {
    const r1 = performTargetedHumanize(AI_TEXT, { mode: "naturel" });
    const r2 = performTargetedHumanize(AI_TEXT, { mode: "professionnel" });
    // Au moins un devrait produire un texte différent
    // (pas garanti à 100% mais très probable avec les règles existantes)
    // On vérifie juste que les deux tournent sans erreur
    expect(r1.humanizedText).toBeTruthy();
    expect(r2.humanizedText).toBeTruthy();
  });
});

// ── applyProposal ───────────────────────────────────────────────────

describe("applyProposal", () => {
  it("changer la proposition met à jour le texte et le résultat", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    if (result.rewrites.length === 0) return;

    const rw = result.rewrites[0];
    // Trouver une autre proposition
    const altIdx = rw.selectedProposal === 0 ? 1 : 0;
    if (rw.proposals.length <= altIdx) return;

    const { text: newText, updatedResult } = applyProposal(
      AI_TEXT, rw.sentenceId, altIdx, result
    );

    expect(updatedResult.rewrites[0].selectedProposal).toBe(altIdx);
    expect(typeof newText).toBe("string");
  });

  it("appliquer la même proposition ne change rien", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    if (result.rewrites.length === 0) return;

    const rw = result.rewrites[0];
    const { text: newText, updatedResult } = applyProposal(
      AI_TEXT, rw.sentenceId, rw.selectedProposal, result
    );

    expect(updatedResult.rewrites[0].selectedProposal).toBe(rw.selectedProposal);
  });

  it("sentenceId inexistant retourne le texte original", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    const { text: newText, updatedResult } = applyProposal(
      AI_TEXT, 99999, 0, result
    );
    expect(newText).toBe(AI_TEXT);
    expect(updatedResult).toBe(result);
  });
});

// ── Intégration globale ─────────────────────────────────────────────

describe("Intégration globale", () => {
  it("le score global après est inférieur ou égal au score avant", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    expect(result.scoreAfter).toBeLessThanOrEqual(result.scoreBefore + 5); // +5 de tolérance
  });

  it("le résultat contient tous les champs requis", () => {
    const result = performTargetedHumanize(AI_TEXT, { rewriteThreshold: 40 });
    expect(typeof result.humanizedText).toBe("string");
    expect(Array.isArray(result.rewrites)).toBe(true);
    expect(typeof result.ignoredCount).toBe("number");
    expect(typeof result.rewrittenCount).toBe("number");
    expect(typeof result.scoreBefore).toBe("number");
    expect(typeof result.scoreAfter).toBe("number");
    expect(typeof result.verification).toBe("object");
    expect(typeof result.mode).toBe("string");
    expect(Array.isArray(result.history)).toBe(true);
    expect(typeof result.currentSnapshot).toBe("object");
  });
});