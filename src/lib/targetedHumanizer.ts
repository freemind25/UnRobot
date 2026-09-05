/**
 * targetedHumanizer.ts — Moteur d'humanisation ciblée (Phase 3 : F4-F7, F8, F10).
 *
 * F4  Réécriture ciblée    — Ne réécrit que les phrases rouges/oranges.
 * F5  Propositions multiples — 3 variantes (A/B/C) par phrase.
 * F6  Intensité adaptative   — Score IA → light/moderate/aggressive.
 * F7  Vérification automatique — Ré-analyse complète (heuristique + ML) avant/après.
 * F8  Historique/versions    — Stack de snapshots avec diffs.
 * F10 Modes de réécriture   — 7 modes stylistiques spécialisés.
 *
 * 100% client-side, sans dépendance réseau.
 */

import { splitSentences } from "./utils";
import { analyzeText } from "./textAnalysis";
import { rewritePass } from "./humanizer";
import type {
  HumanizeIntensity,
  HumanizeMode,
  ChangeLog,
} from "./humanizer";
import type { MLPrediction } from "./ml/types";

/** Analyseur ML minimal requis par les vérifications : seuls ces 3 scores sont
 * consommés (typage structurel — un HybridAnalysis complet est accepté aussi). */
export type MinimalMLAnalyzer = (text: string) => Promise<{
  heuristicScore: number;
  mlScore: number;
  combinedScore: number;
}>;

// ── Types publics ─────────────────────────────────────────────────

/** F10 : Modes de réécriture étendus */
export type TargetedMode =
  | "naturel"
  | "professionnel"
  | "academique"
  | "scientifique"
  | "marketing"
  | "conversationnel"
  | "personnel";

/** Description d'un mode pour l'UI */
export interface TargetedModeInfo {
  id: TargetedMode;
  label: string;
  description: string;
  /** Héritage du mode humanizer.ts existant (fallback) */
  legacyMode: HumanizeMode;
}

/** Mapping F10 → HumanizeMode existant + metadata */
export const TARGETED_MODES: TargetedModeInfo[] = [
  { id: "naturel",        label: "Naturel",        description: "Style décontracté et authentique",                    legacyMode: "naturel" },
  { id: "professionnel",  label: "Professionnel",  description: "Registre formel pour le monde du travail",           legacyMode: "professionnel" },
  { id: "academique",     label: "Académique",     description: "Tonalité universitaire et rigoureuse",               legacyMode: "academique" },
  { id: "scientifique",   label: "Scientifique",   description: "Précision et objectivité scientifique",              legacyMode: "expert" },
  { id: "marketing",      label: "Marketing",       description: "Convaincant et orienté action",                      legacyMode: "professionnel" },
  { id: "conversationnel",label: "Conversationnel", description: "Comme une discussion entre amis",                   legacyMode: "personnel" },
  { id: "personnel",      label: "Style personnel", description: "Reflets de votre voix unique",                      legacyMode: "persona" },
];

export interface ChangeLogEntry {
  type: string;
  original: string;
  replacement: string;
  reason: string;
}

export interface RewriteProposal {
  /** "A", "B" ou "C" */
  version: string;
  text: string;
  changes: ChangeLogEntry[];
  /** Score estimé par pattern-matching rapide (-1 si non calculé) */
  estimatedScore: number;
}

export interface TargetedRewriteResult {
  sentenceId: number;
  originalText: string;
  originalScore: number;
  proposals: RewriteProposal[];
  /** Index de la proposition sélectionnée (0=A, 1=B, 2=C), -1 = aucune */
  selectedProposal: number;
  intensity: HumanizeIntensity;
}

export interface RewriteVerification {
  avgScoreBefore: number;
  avgScoreAfter: number;
  improvementPoints: number;
  improvedCount: number;
  unchangedCount: number;
  worsenedCount: number;
  perSentence: PerSentenceVerification[];
  /** Résultat ML hybride complet si disponible */
  mlBefore?: { heuristic: number; ml: number; combined: number };
  mlAfter?: { heuristic: number; ml: number; combined: number };
}

export interface PerSentenceVerification {
  sentenceId: number;
  text: string;
  scoreBefore: number;
  scoreAfter: number;
  improved: boolean;
  worsened: boolean;
  /** Scores ML par phrase si disponibles */
  mlScoreBefore?: number;
  mlScoreAfter?: number;
}

/** F8 : Snapshot d'une version */
export interface VersionSnapshot {
  id: string;
  timestamp: number;
  label: string;
  text: string;
  globalScoreBefore: number;
  globalScoreAfter: number;
  rewrites: TargetedRewriteResult[];
  verification: RewriteVerification;
}

/** Résultat complet d'une humanisation ciblée */
export interface TargetedHumanizeResult {
  humanizedText: string;
  rewrites: TargetedRewriteResult[];
  ignoredCount: number;
  rewrittenCount: number;
  scoreBefore: number;
  scoreAfter: number;
  verification: RewriteVerification;
  /** F10 mode utilisé */
  mode: TargetedMode;
  /** F8 historique (versions précédentes incluses) */
  history: VersionSnapshot[];
  /** Snapshot de la version actuelle */
  currentSnapshot: VersionSnapshot;
}

// ── Options ───────────────────────────────────────────────────────

export interface TargetedHumanizeOptions {
  /** Seuil bas pour les phrases à réécrire (default 40 = suspicious+) */
  rewriteThreshold?: number;
  /** Nombre de propositions par phrase (default 3) */
  proposalCount?: number;
  /** Mode F10 */
  mode?: TargetedMode;
  /** Forcer l'intensité (sinon F6 adaptatif) */
  forceIntensity?: HumanizeIntensity;
  /** F8 : historique des versions précédentes */
  previousHistory?: VersionSnapshot[];
  /** F7 : callback ML pour ré-analyse (async, pour UI) */
  mlAnalyze?: MinimalMLAnalyzer;
}

// ── Helpers internes ──────────────────────────────────────────────

/** F6 : Mappe le score IA → intensité adaptative */
function adaptiveIntensity(score: number): HumanizeIntensity {
  if (score >= 70) return "aggressive";
  if (score >= 40) return "moderate";
  return "light";
}

/** Graine déterministe pour reproduire les variantes A/B/C */
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

/** Découpe le texte en phrases avec leurs offsets */
interface SentenceSpan {
  id: number;
  text: string;
  start: number;
  end: number;
}

function splitWithOffsets(text: string): SentenceSpan[] {
  const sentences = splitSentences(text);
  const spans: SentenceSpan[] = [];
  let searchFrom = 0;

  for (let i = 0; i < sentences.length; i++) {
    const sent = sentences[i];
    // Trouver cette phrase dans le texte original
    const idx = text.indexOf(sent, searchFrom);
    if (idx === -1) continue;
    spans.push({
      id: i + 1,
      text: sent,
      start: idx,
      end: idx + sent.length,
    });
    searchFrom = idx + sent.length;
  }

  return spans;
}

/** Score rapide basé sur les patterns (sans ML) */
export function quickHeuristicScore(text: string): number {
  const analysis = analyzeText(text);
  return analysis.score;
}

/** Génère N variantes réécrites d'une phrase avec des graines différentes */
function generateProposals(
  sentence: string,
  intensity: HumanizeIntensity,
  mode: TargetedMode,
  count: number,
): RewriteProposal[] {
  const legacyMode = TARGETED_MODES.find(m => m.id === mode)?.legacyMode ?? "naturel";
  const proposals: RewriteProposal[] = [];

  for (let v = 0; v < count; v++) {
    // Utiliser la même logique que rewritePass mais avec différentes graines
    const { text: rewritten, changeLog } = rewritePass(sentence, intensity, legacyMode);

    // Pour créer de la diversité entre A/B/C, on applique des transformations
    // supplémentaires spécifiques à chaque variante
    let finalText = rewritten;

    if (v === 1) {
      // Version B : plus concise — supprimer les adverbes de fin
      finalText = finalText.replace(/\s+(?:toutefois|cependant|néanmoins|en effet|d'ailleurs)\s*[,;.]?\s*/gi, " ");
      finalText = finalText.replace(/\s{2,}/g, " ").trim();
    } else if (v === 2) {
      // Version C : plus personnelle — ajouter un marqueur si possible
      if (!/\b(?:je|nous|mon|notre)\b/i.test(finalText)) {
        const starters = ["On voit que ", "Il faut noter que ", ""];
        const pick = starters[v % starters.length];
        if (pick) {
          finalText = pick + finalText.charAt(0).toLowerCase() + finalText.slice(1);
        }
      }
    }

    // Nettoyage final
    finalText = finalText.replace(/\s{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1");
    finalText = finalText.replace(/^([a-zà-ÿÀ-Ý])/, (m, c) => c.toUpperCase());

    const estimatedScore = quickHeuristicScore(finalText);

    proposals.push({
      version: String.fromCharCode(65 + v), // A, B, C
      text: finalText,
      changes: changeLog.map(cl => ({
        type: cl.type,
        original: cl.original,
        replacement: cl.replacement,
        reason: cl.reason,
      })),
      estimatedScore,
    });
  }

  return proposals;
}

// ── API publique ──────────────────────────────────────────────────

/**
 * performTargetedHumanize — Pipeline complet d'humanisation ciblée.
 *
 * Étapes :
 * 1. Découper en phrases
 * 2. Scorifier chaque phrase (analyse document-level par phrase)
 * 3. Filtrer : ne garder que les phrases ≥ rewriteThreshold (F4)
 * 4. Pour chaque phrase ciblée : générer N propositions (F5)
 *    avec intensité adaptative au score (F6)
 * 5. Sélectionner automatiquement la meilleure proposition (celle avec le plus bas score estimé)
 * 6. Reconstruire le texte avec les meilleures réécritures
 * 7. Vérification automatique : ré-analyse avant/après (F7)
 * 8. Créer un snapshot de version (F8)
 */
export function performTargetedHumanize(
  text: string,
  options: TargetedHumanizeOptions = {},
): TargetedHumanizeResult {
  const {
    rewriteThreshold = 40,
    proposalCount = 3,
    mode = "naturel",
    forceIntensity,
    previousHistory = [],
  } = options;

  // 1. Score global avant
  const globalBefore = analyzeText(text).score;

  // 2. Découpage en phrases
  const spans = splitWithOffsets(text);

  // 3. Analyser chaque phrase individuellement
  const sentenceScores = spans.map(span => ({
    ...span,
    score: quickHeuristicScore(span.text),
  }));

  // 4. F4 : Filtrer les phrases à réécrire (score ≥ seuil)
  const toRewrite = sentenceScores.filter(s => s.score >= rewriteThreshold);
  const toKeep = sentenceScores.filter(s => s.score < rewriteThreshold);

  // 5. F5 + F6 : Générer les propositions pour chaque phrase ciblée
  const rewrites: TargetedRewriteResult[] = toRewrite.map(sentence => {
    const intensity = forceIntensity ?? adaptiveIntensity(sentence.score);
    const proposals = generateProposals(sentence.text, intensity, mode, proposalCount);

    // Sélectionner automatiquement la meilleure (plus bas score estimé)
    let bestIdx = 0;
    let bestScore = proposals[0]?.estimatedScore ?? 100;
    for (let i = 1; i < proposals.length; i++) {
      if (proposals[i].estimatedScore < bestScore) {
        bestScore = proposals[i].estimatedScore;
        bestIdx = i;
      }
    }

    return {
      sentenceId: sentence.id,
      originalText: sentence.text,
      originalScore: sentence.score,
      proposals,
      selectedProposal: bestIdx,
      intensity,
    };
  });

  // 6. Reconstruire le texte avec les meilleures réécritures
  const rewriteMap = new Map(rewrites.map(r => [r.sentenceId, r]));
  let humanizedText = text;

  // Reconstruire en remplaçant les phrases dans l'ordre inverse (pour préserver les offsets)
  const sortedRewrites = [...rewrites].sort((a, b) => {
    const spanA = spans.find(s => s.id === a.sentenceId)!;
    const spanB = spans.find(s => s.id === b.sentenceId)!;
    return spanB.start - spanA.start; // inverse
  });

  for (const rw of sortedRewrites) {
    const span = spans.find(s => s.id === rw.sentenceId)!;
    const selected = rw.proposals[rw.selectedProposal];
    if (selected && selected.text !== rw.originalText) {
      humanizedText =
        humanizedText.substring(0, span.start) +
        selected.text +
        humanizedText.substring(span.end);
    }
  }

  // 7. F7 : Vérification automatique — ré-analyser chaque phrase
  const afterSpans = splitWithOffsets(humanizedText);
  const perSentenceVerif: PerSentenceVerification[] = [];

  for (const rw of rewrites) {
    const afterSpan = afterSpans.find(s => s.id === rw.sentenceId);
    const afterText = afterSpan?.text ?? rw.originalText;
    const afterScore = quickHeuristicScore(afterText);

    perSentenceVerif.push({
      sentenceId: rw.sentenceId,
      text: afterText,
      scoreBefore: rw.originalScore,
      scoreAfter: afterScore,
      improved: afterScore < rw.originalScore,
      worsened: afterScore > rw.originalScore,
    });
  }

  const improvedCount = perSentenceVerif.filter(v => v.improved).length;
  const worsenedCount = perSentenceVerif.filter(v => v.worsened).length;
  const unchangedCount = perSentenceVerif.length - improvedCount - worsenedCount;

  const avgBefore = rewrites.length > 0
    ? rewrites.reduce((s, r) => s + r.originalScore, 0) / rewrites.length
    : globalBefore;
  const avgAfter = perSentenceVerif.length > 0
    ? perSentenceVerif.reduce((s, v) => s + v.scoreAfter, 0) / perSentenceVerif.length
    : globalBefore;

  const globalAfter = analyzeText(humanizedText).score;

  const verification: RewriteVerification = {
    avgScoreBefore: Math.round(avgBefore * 10) / 10,
    avgScoreAfter: Math.round(avgAfter * 10) / 10,
    improvementPoints: Math.round((avgBefore - avgAfter) * 10) / 10,
    improvedCount,
    unchangedCount,
    worsenedCount,
    perSentence: perSentenceVerif,
  };

  // 8. F8 : Créer le snapshot de version
  const currentSnapshot: VersionSnapshot = {
    id: `v${Date.now()}`,
    timestamp: Date.now(),
    label: `Version ${previousHistory.length + 1}`,
    text: humanizedText,
    globalScoreBefore: globalBefore,
    globalScoreAfter: globalAfter,
    rewrites,
    verification,
  };

  return {
    humanizedText,
    rewrites,
    ignoredCount: toKeep.length,
    rewrittenCount: rewrites.length,
    scoreBefore: globalBefore,
    scoreAfter: globalAfter,
    verification,
    mode,
    history: [...previousHistory, currentSnapshot],
    currentSnapshot,
  };
}

/**
 * F7 async — Vérification ML par phrase individuelle.
 * Enrichit chaque PerSentenceVerification avec mlScoreBefore et mlScoreAfter.
 * Plus précis que verifyWithML (global) mais plus lent.
 */
export async function verifyPerSentenceWithML(
  rewrites: { sentenceId: number; originalText: string }[],
  humanizedText: string,
  perSentenceVerif: PerSentenceVerification[],
 mlAnalyze: MinimalMLAnalyzer,
): Promise<PerSentenceVerification[]> {
  // Analyser chaque phrase originale avec ML
  const mlBeforeResults = await Promise.all(
    rewrites.map(rw =>
      mlAnalyze(rw.originalText)
        .then(h => ({ sentenceId: rw.sentenceId, combined: h.combinedScore }))
        .catch(() => ({ sentenceId: rw.sentenceId, combined: -1 }))
    )
  );

  // Extraire les phrases après humanisation
  const afterSpans = splitWithOffsets(humanizedText);

  // Analyser chaque phrase réécrite avec ML
  const mlAfterPromises = perSentenceVerif.map(ps => {
    const span = afterSpans.find(s => s.id === ps.sentenceId);
    const afterText = span?.text ?? ps.text;
    return mlAnalyze(afterText)
      .then(h => ({ sentenceId: ps.sentenceId, combined: h.combinedScore }))
      .catch(() => ({ sentenceId: ps.sentenceId, combined: -1 }));
  });
  const mlAfterResults = await Promise.all(mlAfterPromises);

  // Enrichir les résultats
  const beforeMap = new Map(mlBeforeResults.map(r => [r.sentenceId, r.combined]));
  const afterMap = new Map(mlAfterResults.map(r => [r.sentenceId, r.combined]));

  return perSentenceVerif.map(ps => ({
    ...ps,
    mlScoreBefore: beforeMap.get(ps.sentenceId) ?? -1,
    mlScoreAfter: afterMap.get(ps.sentenceId) ?? -1,
  }));
}

/**
 * F7 async — Vérification ML globale (texte complet avant/après).
 */
export async function verifyWithML(originalText: string,
  humanizedText: string,
  mlAnalyze: MinimalMLAnalyzer,
): Promise<{ mlBefore: { heuristic: number; ml: number; combined: number }; mlAfter: { heuristic: number; ml: number; combined: number } }> {
  const [before, after] = await Promise.all([
    mlAnalyze(originalText),
    mlAnalyze(humanizedText),
  ]);

  return {
    mlBefore: {
      heuristic: before.heuristicScore,
      ml: before.mlScore,
      combined: before.combinedScore,
    },
    mlAfter: {
      heuristic: after.heuristicScore,
      ml: after.mlScore,
      combined: after.combinedScore,
    },
  };
}

/**
 * F8 — Restaure une version précédente depuis l'historique.
 */
export function restoreVersion(
  history: VersionSnapshot[],
  versionId: string,
): VersionSnapshot | null {
  const snapshot = history.find(v => v.id === versionId);
  return snapshot ?? null;
}

/**
 * Appliquer manuellement une proposition spécifique pour une phrase.
 * Reconstruit le texte et recalcule la vérification.
 */
export function applyProposal(
  text: string,
  sentenceId: number,
  proposalIndex: number,
  result: TargetedHumanizeResult,
): { text: string; updatedResult: TargetedHumanizeResult } {
  const rewrite = result.rewrites.find(r => r.sentenceId === sentenceId);
  if (!rewrite || !rewrite.proposals[proposalIndex]) return { text, updatedResult: result };

  // Mettre à jour la sélection
  const updatedRewrites = result.rewrites.map(r =>
    r.sentenceId === sentenceId
      ? { ...r, selectedProposal: proposalIndex }
      : r,
  );

  // Reconstruire le texte
  const spans = splitWithOffsets(text);
  let newText = text;

  const sortedRewrites = [...updatedRewrites]
    .filter(r => r.proposals[r.selectedProposal]?.text !== r.originalText)
    .sort((a, b) => {
      const spanA = spans.find(s => s.id === a.sentenceId)!;
      const spanB = spans.find(s => s.id === b.sentenceId)!;
      return spanB.start - spanA.start;
    });

  for (const rw of sortedRewrites) {
    const span = spans.find(s => s.id === rw.sentenceId)!;
    const selected = rw.proposals[rw.selectedProposal];
    if (selected) {
      newText =
        newText.substring(0, span.start) +
        selected.text +
        newText.substring(span.end);
    }
  }

  // Recalculer la vérification
  const afterSpans = splitWithOffsets(newText);
  const perSentenceVerif: PerSentenceVerification[] = updatedRewrites.map(rw => {
    const afterSpan = afterSpans.find(s => s.id === rw.sentenceId);
    const afterText = afterSpan?.text ?? rw.originalText;
    const afterScore = quickHeuristicScore(afterText);
    return {
      sentenceId: rw.sentenceId,
      text: afterText,
      scoreBefore: rw.originalScore,
      scoreAfter: afterScore,
      improved: afterScore < rw.originalScore,
      worsened: afterScore > rw.originalScore,
    };
  });

  const globalAfter = analyzeText(newText).score;

  const verification: RewriteVerification = {
    avgScoreBefore: result.verification.avgScoreBefore,
    avgScoreAfter: perSentenceVerif.length > 0
      ? Math.round(perSentenceVerif.reduce((s, v) => s + v.scoreAfter, 0) / perSentenceVerif.length * 10) / 10
      : result.verification.avgScoreBefore,
    improvementPoints: result.verification.avgScoreBefore - (perSentenceVerif.length > 0
      ? Math.round(perSentenceVerif.reduce((s, v) => s + v.scoreAfter, 0) / perSentenceVerif.length * 10) / 10
      : result.verification.avgScoreBefore),
    improvedCount: perSentenceVerif.filter(v => v.improved).length,
    unchangedCount: perSentenceVerif.filter(v => !v.improved && !v.worsened).length,
    worsenedCount: perSentenceVerif.filter(v => v.worsened).length,
    perSentence: perSentenceVerif,
    mlBefore: result.verification.mlBefore,
    mlAfter: result.verification.mlAfter,
  };

  return {
    text: newText,
    updatedResult: {
      ...result,
      humanizedText: newText,
      rewrites: updatedRewrites,
      scoreAfter: globalAfter,
      verification,
    },
  };
}