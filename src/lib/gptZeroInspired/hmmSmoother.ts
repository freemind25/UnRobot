/**
 * hmmSmoother.ts — Lissage HMM (Hidden Markov Model) des scores par phrase.
 *
 * Inspiré de GPTZero qui fut le pionnier du highlighting par HMM
 * (diffusé sur Anderson Cooper 360).
 *
 * Principe : les scores par phrase sont indépendants et peuvent
 * produire des faux positifs isolés (une phrase humaine mal notée
 * entourée de phrases humaines). Un HMM à 2 états (HUMAN / AI)
 * lisse ces artefacts en tenant compte du contexte séquentiel.
 *
 * États cachés : H (humain), A (IA)
 * Observations : score de chaque phrase (discrétisé en 3 bins)
 *
 * Ce n'est pas un vrai HMM entraîné (pas de données d'entraînement
 * pour les transitions) mais un HMM à paramètres fixés calibrés
 * pour réduire les faux positifs isolés.
 */

// ── Types ──────────────────────────────────────────────────────────

export type HMMState = "H" | "A";

export interface HMMSentenceResult {
  /** État lissé par le HMM */
  state: HMMState;
  /** Score original */
  originalScore: number;
  /** Score lissé (ajusté par le contexte séquentiel) */
  smoothedScore: number;
  /** Probabilité postérieure de l'état AI */
  aiProbability: number;
  /** La phrase a-t-elle été reclassée par le HMM ? */
  wasReclassified: boolean;
}

// ── Paramètres HMM ─────────────────────────────────────────────────

/**
 * Probabilités de transition (calibrées pour pénaliser les changements d'état isolés).
 * P(H→H) = 0.85, P(H→A) = 0.15
 * P(A→A) = 0.85, P(A→H) = 0.15
 *
 * Cela signifie qu'un changement d'état isolé (une seule phrase) est peu probable.
 * Seule une séquence de 2+ phrases dans l'autre état sera acceptée.
 */
const TRANSITION: Record<HMMState, Record<HMMState, number>> = {
  H: { H: 0.85, A: 0.15 },
  A: { H: 0.15, A: 0.85 },
};

/** Probabilités initiales (légère偏向 humain) */
const INITIAL: Record<HMMState, number> = { H: 0.6, A: 0.4 };

/**
 * Seuil de discrétisation.
 * score < T_LOW → bin 0 (probablement humain)
 * score < T_HIGH → bin 1 (incertain)
 * score >= T_HIGH → bin 2 (probablement IA)
 */
const T_LOW = 35;
const T_HIGH = 60;

/**
 * Probabilités d'émission P(observation | state).
 * Les bins sont : 0=low, 1=mid, 2=high
 */
const EMISSION: Record<HMMState, number[]> = {
  // P(bin | H) — les textes humains ont surtout des scores bas
  H: [0.65, 0.25, 0.10],
  // P(bin | A) — les textes IA ont surtout des scores hauts
  A: [0.08, 0.22, 0.70],
};

// ── Discrétisation ─────────────────────────────────────────────────

function discretize(score: number): number {
  if (score < T_LOW) return 0;
  if (score < T_HIGH) return 1;
  return 2;
}

// ── Algorithme Forward-Backward ────────────────────────────────────

/**
 * Viterbi simplifié : trouve la séquence d'états la plus probable
 * puis calcule les probabilités postérieures.
 */
function viterbi(obs: number[]): { states: HMMState[]; posteriors: number[] } {
  const T = obs.length;
  if (T === 0) return { states: [], posteriors: [] };

  const states: HMMState[] = ["H", "A"];

  // Viterbi forward pass
  // dp[t][s] = log-probabilité du meilleur chemin jusqu'à t finissant en s
  const dp: number[][] = Array.from({ length: T }, () => [0, 0]);
  const backptr: number[][] = Array.from({ length: T }, () => [0, 0]);

  // Initialisation
  for (let s = 0; s < 2; s++) {
    const logInit = Math.log(INITIAL[states[s]]);
    const logEmit = Math.log(EMISSION[states[s]][obs[0]]);
    dp[0][s] = logInit + logEmit;
  }

  // Récursion
  for (let t = 1; t < T; t++) {
    for (let s = 0; s < 2; s++) {
      let bestVal = -Infinity;
      let bestPrev = 0;
      for (let ps = 0; ps < 2; ps++) {
        const val = dp[t - 1][ps] + Math.log(TRANSITION[states[ps]][states[s]]) + Math.log(EMISSION[states[s]][obs[t]]);
        if (val > bestVal) {
          bestVal = val;
          bestPrev = ps;
        }
      }
      dp[t][s] = bestVal;
      backptr[t][s] = bestPrev;
    }
  }

  // Backtrace
  const bestPath: HMMState[] = new Array(T);
  let lastState = dp[T - 1][0] > dp[T - 1][1] ? 0 : 1;
  bestPath[T - 1] = states[lastState];
  for (let t = T - 2; t >= 0; t--) {
    lastState = backptr[t + 1][lastState];
    bestPath[t] = states[lastState];
  }

  // Probabilités postérieures simplifiées (softmax du dernier layer)
  const posteriors: number[] = [];
  for (let t = 0; t < T; t++) {
    // P(AI | obs_t) ≈ softmax entre les deux états au temps t
    const logH = dp[t][0];
    const logA = dp[t][1];
    // Si on force l'état au temps t dans le meilleur chemin, utiliser une approximation
    const probAI = bestPath[t] === "A"
      ? 0.5 + (logA - logH) / 10  // Plus la différence est grande, plus on est confiant
      : 0.5 - (logA - logH) / 10;
    posteriors.push(Math.max(0.05, Math.min(0.95, 0.5 + (logA - logH) * 0.1)));
  }

  return { states: bestPath, posteriors };
}

// ── Score lissé ────────────────────────────────────────────────────

/**
 * Convertit la probabilité postérieure AI en un score lissé.
 * P(AI) = 0 → score = 0, P(AI) = 1 → score = 100
 */
function probabilityToScore(pAI: number): number {
  return Math.round(pAI * 100);
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Lisse les scores par phrase avec un HMM à 2 états.
 *
 * @param sentenceScores - Scores bruts par phrase (0-100)
 * @returns Résultats lissés avec états HMM et probabilités
 */
export function smoothWithHMM(sentenceScores: number[]): HMMSentenceResult[] {
  if (sentenceScores.length === 0) return [];

  // Discrétiser les observations
  const observations = sentenceScores.map(discretize);

  // Viterbi
  const { states, posteriors } = viterbi(observations);

  // Construire les résultats
  return sentenceScores.map((originalScore, i) => {
    const smoothedScore = probabilityToScore(posteriors[i]);
    const wasReclassified =
      (originalScore >= T_HIGH && states[i] === "H") ||
      (originalScore < T_LOW && states[i] === "A");

    return {
      state: states[i],
      originalScore,
      smoothedScore,
      aiProbability: Math.round(posteriors[i] * 1000) / 1000,
      wasReclassified,
    };
  });
}

/**
 * Retourne uniquement les scores lissés (pour compatibilité avec
 * les systèmes existants qui attendent des nombres).
 */
export function getSmoothedScores(sentenceScores: number[]): number[] {
  return smoothWithHMM(sentenceScores).map(r => r.smoothedScore);
}