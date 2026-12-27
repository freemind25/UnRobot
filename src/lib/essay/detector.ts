// Heuristiques pédagogiques inspirées du clone EssayLab (Aithor/Pangram).
// Aucune dépendance externe : tout tourne dans le navigateur.

export const ESSAY_SYNONYMS: Record<string, string> = {
  "transforme": "modifie",
  "transformer": "modifier",
  "permettant": "qui permet",
  "permet": "autorise",
  "chaque": "tous les",
  "étudiant": "apprenant",
  "étudiants": "apprenants",
  "éducation": "enseignement",
  "intelligence": "IA",
  "artificielle": "générative",
  "impact": "influence",
  "importante": "essentielle",
  "importance": "portée",
  "analyse": "examen",
  "sujet": "thème",
  "travail": "recherche",
  "résultats": "données",
  "permettent": "autorisent",
  "évolution": "progression",
  "contexte": "cadre",
  "actuel": "contemporain",
};

// Alias utilisé par les moteurs (même table).
export const SYNONYMS: Record<string, string> = ESSAY_SYNONYMS;

export const STOCK_OPENERS: string[] = [
  "En conclusion, ", "Il est important de noter que ", "Il est nécessaire de souligner que ",
  "Il convient de noter que ", "Il est important de ", "Il est nécessaire de ",
  "En effet, ", "De plus, ", "D'autre part, ", "D'une part, ",
];

const AI_MARKERS = [
  "en conclusion", "d'une part", "d'autre part", "il est nécessaire", "il est important",
  "cette analyse", "les études", "permet de", "en effet", "néanmoins", "toutefois", "de plus", "il serait",
  "cette évolution", "constitue", "mérite", "la problématique", "nous définirons", "cette clarification",
  "les perspectives", "les travaux récents", "l'analyse révèle", "arguments convergents", "approche nuancée",
];

const OPENERS = /^(le |la |les |ce |cette |ces |il |elle |en |dans |l')/i;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export interface DetectionSegment {
  text: string;
  label: "Human" | "AI-Assisted" | "AI-Generated";
  ai_assistance_score: number;
  humanizer_score: number;
  is_humanized: boolean;
  confidence: "High" | "Medium" | "Low";
  class_probabilities: [number, number, number]; // [Human, AI-Assisted, AI-Generated]
}

export interface DetectionResult {
  segments: DetectionSegment[];
  fraction_human: number;
  fraction_ai_assisted: number;
  fraction_ai: number;
  prediction_short: "Human" | "AI" | "Mixed";
  headline: string;
  calibrated_confidence: "High" | "Medium" | "Low";
  num_human_segments: number;
  num_ai_assisted_segments: number;
  num_ai_segments: number;
}

export function splitSentences(text: string): string[] {
  const out: string[] = [];
  const re = /[^.!?]+[.!?]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].trim().length) out.push(m[0]);
  }
  return out;
}

export function detectAiText(text: string): DetectionResult {
  if (!text.trim()) {
    return {
      segments: [],
      fraction_human: 0,
      fraction_ai_assisted: 0,
      fraction_ai: 0,
      prediction_short: "Human",
      headline: "",
      calibrated_confidence: "Low",
      num_human_segments: 0,
      num_ai_assisted_segments: 0,
      num_ai_segments: 0,
    };
  }

  const segments: DetectionSegment[] = splitSentences(text).map(sentence => {
    const words = sentence.split(/\s+/).filter(Boolean);
    const diversity = new Set(words.map(w => w.toLowerCase().replace(/[^\wà-ÿ]/g, ""))).size / Math.max(1, words.length);
    const markerCount = AI_MARKERS.filter(m => sentence.toLowerCase().includes(m)).length;
    const hasPunctuation = /[;:—–?!«]/.test(sentence);
    const isLong = words.length > 28;
    const startsWithOpener = OPENERS.test(sentence.trim());

    const humanizerHits = Object.values(ESSAY_SYNONYMS).filter(v =>
      new RegExp("(?<![A-Za-zÀ-ÿ])" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-zÀ-ÿ])", "i").test(sentence)
    ).length;

    let ai = 0.34;
    ai += 0.10 * markerCount;
    if (hasPunctuation) ai -= 0.18;
    if (diversity < 0.55) ai += 0.12;
    if (isLong) ai += 0.06;
    if (startsWithOpener) ai += 0.08;
    ai = clamp(ai, 0.03, 0.985);

    const label: DetectionSegment["label"] =
      ai >= 0.80 ? "AI-Generated" : ai >= 0.35 ? "AI-Assisted" : "Human";

    let humanizer = clamp(humanizerHits * 0.35 + (hasPunctuation ? 0.05 : 0), 0, 0.97);
    if (label === "Human") humanizer = 0;

    const gap = Math.abs(ai - 0.5);
    const confidence: DetectionSegment["confidence"] =
      gap > 0.30 ? "High" : gap > 0.15 ? "Medium" : "Low";

    const pGen = clamp(ai - 0.06, 0, 1);
    const pAss = clamp(0.5 - Math.abs(ai - 0.5), 0, 1) * 0.5;
    const pHum = clamp(1 - pGen - pAss, 0, 1);

    return {
      text: sentence,
      label,
      ai_assistance_score: +ai.toFixed(2),
      humanizer_score: +humanizer.toFixed(2),
      is_humanized: humanizer >= 0.5,
      confidence,
      class_probabilities: [+pHum.toFixed(2), +pAss.toFixed(2), +pGen.toFixed(2)] as [number, number, number],
    };
  });

  const total = text.length || 1;
  let human = 0, assisted = 0, generated = 0;
  let numHuman = 0, numAssisted = 0, numGen = 0;
  for (const seg of segments) {
    const weight = seg.text.length;
    if (seg.label === "Human") { human += weight; numHuman++; }
    else if (seg.label === "AI-Assisted") { assisted += weight; numAssisted++; }
    else { generated += weight; numGen++; }
  }

  const fractionHuman = human / total;
  const fractionAssisted = assisted / total;
  const fractionGenerated = generated / total;

  const prediction: DetectionResult["prediction_short"] =
    fractionHuman >= 0.90 ? "Human" : fractionGenerated >= 0.80 ? "AI" : "Mixed";

  const headline =
    fractionGenerated > 0.6
      ? "Document majoritairement généré par IA"
      : fractionGenerated > 0.25
      ? "Document mixte : écriture humaine et sections générées"
      : "Document majoritairement humain";

  const calibrated: DetectionResult["calibrated_confidence"] =
    Math.max(fractionHuman, fractionGenerated) > 0.8 ? "High"
    : Math.max(fractionHuman, fractionGenerated) > 0.5 ? "Medium" : "Low";

  return {
    segments,
    fraction_human: fractionHuman,
    fraction_ai_assisted: fractionAssisted,
    fraction_ai: fractionGenerated,
    prediction_short: prediction,
    headline,
    calibrated_confidence: calibrated,
    num_human_segments: numHuman,
    num_ai_assisted_segments: numAssisted,
    num_ai_segments: numGen,
  };
}

export function weightedAISignal(r: DetectionResult): number {
  return r.fraction_ai + r.fraction_ai_assisted / 2;
}

export function meanAIScore(r: DetectionResult): number {
  if (!r.segments.length) return 0;
  return r.segments.reduce((a, s) => a + s.ai_assistance_score, 0) / r.segments.length;
}

// ----- Éléments verrouillés -----
