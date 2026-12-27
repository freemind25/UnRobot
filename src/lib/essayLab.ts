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
}

export interface DetectionResult {
  segments: DetectionSegment[];
  fraction_human: number;
  fraction_ai_assisted: number;
  fraction_ai: number;
  prediction_short: "Human" | "AI" | "Mixed";
  headline: string;
}

function splitSentences(text: string): string[] {
  const out: string[] = [];
  const re = /[^.!?]+[.!?]*\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].trim().length) out.push(m[0]);
  }
  return out;
}

export function detectAiText(text: string): DetectionResult {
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

    return {
      text: sentence,
      label,
      ai_assistance_score: +ai.toFixed(2),
      humanizer_score: +humanizer.toFixed(2),
      is_humanized: humanizer >= 0.5,
      confidence,
    };
  });

  const total = text.length || 1;
  let human = 0, assisted = 0, generated = 0;
  for (const seg of segments) {
    const weight = seg.text.length;
    if (seg.label === "Human") human += weight;
    else if (seg.label === "AI-Assisted") assisted += weight;
    else generated += weight;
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

  return {
    segments,
    fraction_human: fractionHuman,
    fraction_ai_assisted: fractionAssisted,
    fraction_ai: fractionGenerated,
    prediction_short: prediction,
    headline,
  };
}

export function paraphraseText(input: string): { out: string; swaps: number } {
  const entries = Object.entries(ESSAY_SYNONYMS);
  const pattern = new RegExp(
    "(?<![A-Za-zÀ-ÿ])(" + entries.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-zÀ-ÿ])",
    "gi"
  );
  let swaps = 0;
  const marked = input.replace(pattern, (m) => {
    const hit = entries.find(([k]) => k.toLowerCase() === m.toLowerCase());
    if (hit) {
      swaps++;
      return "⟦" + hit[1] + "⟧";
    }
    return m;
  });
  const out = escHtml(marked).replace(/⟦/g, "<mark>").replace(/⟧/g, "</mark>");
  return { out, swaps };
}
