/**
 * confidenceCategories.ts — Catégories de confiance GPTZero-style.
 *
 * Au lieu d'un score brut 0-100, on mappe en 5 catégories calibrées
 * par langue, inspirées de GPTZero (uncertain / moderate / high).
 *
 * Les seuils sont dérivés des calibration ML par langue :
 * - EN : threshold=50 → very_likely_human <25, likely_human <50, unclear <65, likely_ai <75, very_likely_ai ≥75
 * - FR : threshold=30 → very_likely_human <15, likely_human <30, unclear <39, likely_ai <45, very_likely_ai ≥45
 * - AR : threshold=45 → very_likely_human <23, likely_human <45, unclear <59, likely_ai <68, very_likely_ai ≥68
 * - Default : threshold=40
 */

// ── Types ──────────────────────────────────────────────────────────

export type ConfidenceCategory =
  | "very_likely_human"
  | "likely_human"
  | "uncertain"
  | "likely_ai"
  | "very_likely_ai";

export interface ConfidenceResult {
  category: ConfidenceCategory;
  label: string;
  description: string;
  /** Erreur moyenne estimée pour cette catégorie */
  estimatedErrorRate: number;
  /** Seuils utilisés [vlHuman, lHuman, uncertain, lAI, vlAI] */
  thresholds: number[];
}

// ── Seuils par langue (dérivés de perLanguageThresholds) ────────────

const THRESHOLDS_BY_LANG: Record<string, number[]> = {
  en: [25, 50, 65, 75],   // ML threshold = 50
  fr: [15, 30, 39, 45],   // ML threshold = 30
  ar: [23, 45, 59, 68],   // ML threshold = 45
};

const DEFAULT_THRESHOLDS = [20, 40, 52, 60]; // threshold ~40

// ── Labels ──────────────────────────────────────────────────────────

const CATEGORY_META: Record<ConfidenceCategory, { label: string; description: string; errorRate: number }> = {
  very_likely_human: {
    label: "Très probablement humain",
    description: "Taux d'erreur estimé < 0.5%. Les caractéristiques textuelles sont clairement humaines.",
    errorRate: 0.005,
  },
  likely_human: {
    label: "Probablement humain",
    description: "Taux d'erreur estimé < 3%. Quelques signes ambigus mais dominante humaine.",
    errorRate: 0.03,
  },
  uncertain: {
    label: "Incertain",
    description: "Zone ambiguë. Le texte présente des caractéristiques mixtes — ne pas tirer de conclusion définitive.",
    errorRate: 0.15,
  },
  likely_ai: {
    label: "Probablement généré par IA",
    description: "Taux d'erreur estimé < 3%. Plusieurs signaux forts pointent vers la génération IA.",
    errorRate: 0.03,
  },
  very_likely_ai: {
    label: "Très probablement généré par IA",
    description: "Taux d'erreur estimé < 0.5%. Les marqueurs IA sont clairs et concordants.",
    errorRate: 0.005,
  },
};

// ── Détection de langue simplifiée ───────────────────────────────────

function detectLang(text: string): string {
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) return "ar";
  const frM = /\b(le|la|les|de|des|du|un|une|et|est|que|qui|dans|pour|pas|sur|ce)\b/i;
  const enM = /\b(the|is|are|was|were|and|or|but|in|on|at|to|for|of|with|this|that)\b/i;
  return ((text.match(frM) ?? []).length > (text.match(enM) ?? []).length) ? "fr" : "en";
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Calcule la catégorie de confiance GPTZero-style.
 *
 * @param score - Score composite IA (0-100)
 * @param text - Texte original (pour détection langue)
 * @returns ConfidenceResult avec catégorie, label et métadonnées
 */
export function computeConfidenceCategory(score: number, text: string): ConfidenceResult {
  const lang = detectLang(text);
  const thresholds = THRESHOLDS_BY_LANG[lang] ?? DEFAULT_THRESHOLDS;
  const [t1, t2, t3, t4] = thresholds;

  let category: ConfidenceCategory;
  if (score < t1) category = "very_likely_human";
  else if (score < t2) category = "likely_human";
  else if (score < t3) category = "uncertain";
  else if (score < t4) category = "likely_ai";
  else category = "very_likely_ai";

  const meta = CATEGORY_META[category];
  return {
    category,
    label: meta.label,
    description: meta.description,
    estimatedErrorRate: meta.errorRate,
    thresholds,
  };
}

/**
 * Retourne la couleur Tailwind pour une catégorie de confiance.
 */
export function getConfidenceColor(category: ConfidenceCategory): {
  text: string;
  bg: string;
  border: string;
  progress: string;
} {
  switch (category) {
    case "very_likely_human":
      return { text: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", progress: "bg-emerald-500" };
    case "likely_human":
      return { text: "text-emerald-500/80 dark:text-emerald-400/80", bg: "bg-emerald-500/5", border: "border-emerald-500/20", progress: "bg-emerald-400" };
    case "uncertain":
      return { text: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/30", progress: "bg-amber-500" };
    case "likely_ai":
      return { text: "text-orange-500", bg: "bg-orange-500/10", border: "border-orange-500/30", progress: "bg-orange-500" };
    case "very_likely_ai":
      return { text: "text-red-600 dark:text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", progress: "bg-red-500" };
  }
}