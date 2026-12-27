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
export function protectFacts(text: string): { t: string; locked: string[] } {
  const locked: string[] = [];
  const put = (s: string) => { locked.push(s); return `⟦LOCK${locked.length - 1}⟧`; };
  const t = text
    .replace(/«[^»]*»|"[^"]{2,}"/g, put)
    .replace(/\b(?:\d{1,4}(?:[.,]\d+)*|\d{4})\s*(?:%|ans|élèves|étudiants|mots|€|\$)?/g, put);
  return { t, locked };
}
export function restoreFacts(text: string, locked: string[]): string {
  return text.replace(/⟦LOCK(\d+)⟧/g, (_, i) => locked[+i] ?? "");
}
export function lockSpans(s: string): boolean {
  return /«[^»]*»|"[^"]{2,}"|\d/.test(s);
}

// ----- Pipeline 1 : synonymes -----
export interface EngineResult { text: string; stats: string; swaps: number; engine: string; }

export function engineSyn(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  const entries = Object.entries(SYNONYMS);
  const pattern = new RegExp(
    "(?<![A-Za-zÀ-ÿ])(" + entries.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-zÀ-ÿ])",
    "gi"
  );
  let swaps = 0;
  const out = t.replace(pattern, (m) => {
    const hit = entries.find(([k]) => k.toLowerCase() === m.toLowerCase());
    if (hit) { swaps++; return hit[1]; }
    return m;
  });
  return { text: restoreFacts(out, locked), stats: `${swaps} substitution${swaps > 1 ? "s" : ""}`, swaps, engine: "syn" };
}

// ----- Pipeline 2 : rythme & burstiness -----
export function engineRhythm(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let splitCount = 0, openerCount = 0;
  const out = splitSentences(t).map((s) => {
    let txt = s;
    for (const op of STOCK_OPENERS) {
      if (txt.toLowerCase().startsWith(op.toLowerCase())) {
        txt = txt.slice(op.length); openerCount++; break;
      }
    }
    const words = txt.split(/\s+/).filter(Boolean);
    if (words.length > 26 && !lockSpans(txt)) {
      const cut = txt.search(/, (?:mais|donc|et |puis|alors|cependant|car|ainsi)| ; |, qui /);
      if (cut > 20 && cut < txt.length - 30) {
        txt = txt.slice(0, cut + 1).trim() + " " + txt.slice(cut + 2).trim();
        splitCount++;
      }
    }
    return txt;
  }).join("");
  return {
    text: restoreFacts(out, locked),
    stats: `${openerCount} ouvreur${openerCount > 1 ? "s" : ""} supprimé${openerCount > 1 ? "s" : ""}, ${splitCount} phrase${splitCount > 1 ? "s" : ""} scindée${splitCount > 1 ? "s" : ""}`,
    swaps: openerCount + splitCount, engine: "rhythm",
  };
}

// ----- Pipeline 3 : structure acteur/action -----
export function engineStructure(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let flips = 0, clefts = 0, timeMoves = 0;
  const verbs: Record<string, string> = {
    "permet": "permis", "transforme": "transformé", "modifie": "modifié",
    "facilite": "facilité", "renforce": "renforcé", "produit": "produit",
    "crée": "créé", "génère": "généré",
  };
  const ppToPresent: Record<string, string> = Object.fromEntries(
    Object.entries(verbs).map(([pres, pp]) => [pp, pres])
  );
  const out = splitSentences(t).map((s) => {
    let txt = s;
    if (lockSpans(txt)) return txt;
    for (const [v, pp] of Object.entries(verbs)) {
      const re = new RegExp(
        "(\\b[A-Za-zÀ-ÿ' ]{3,40}?)\\s+" + v + "\\s+(l'|la |le |les |un |une |des |au |aux )?" +
        "([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{2,40}?)\\s*(?=\\s+(?:en\\s|pour\\s|de\\s|dans\\s|qui\\s|afin\\s|grâce\\s)|[,.;:]|$)",
        "i"
      );
      const m = txt.match(re);
      if (m && !/ est | sont /.test(txt)) {
        const lower = (w: string) => w.charAt(0).toLowerCase() + w.slice(1);
        txt = txt.replace(re, (_all, subj, det, obj) => {
          flips++;
          return `${(det ?? "")}${obj.trim()} est ${pp} par ${lower(subj.trim())}`;
        });
        break;
      }
    }
    if (flips === 0) {
      const rePass = /\b([\wÀ-ÿ' -]{2,40}?)\s+(?:est|sont)\s+([\wÀ-ÿ]+)\s+par\s+([\wÀ-ÿ' ]{3,40})/i;
      const mPass = txt.match(rePass);
      const ppRaw = mPass?.[2]?.toLowerCase() ?? "";
      const ppKey = ppToPresent[ppRaw] ? ppRaw : ppRaw.replace(/e$/, "");
      if (mPass && ppToPresent[ppKey]) {
        txt = txt.replace(rePass, (_all, obj, _pp, subj) => {
          flips++;
          return `${subj.trim()} ${ppToPresent[ppKey]} ${obj.trim()}`;
        });
      }
    }
    const reCleft = /\bIl y a\s+(l'|la |le |les |un |une |des )?([\wÀ-ÿ' -]{3,40})\s+qui\s+([\wÀ-ÿ][\wÀ-ÿ' -]{2,})/i;
    const mCleft = txt.match(reCleft);
    if (mCleft) {
      txt = txt.replace(reCleft, (_all, _d, subj, verb) => { clefts++; return `${subj.trim()} ${verb.trim()}`; });
    }
    const mTime = txt.match(/^(.+?)(,\s*(?:aujourd'hui|actuellement|désormais|de nos jours))(\.|$)/i);
    if (mTime) {
      txt = `${mTime[2].replace(/^,\s*/, "")}, ${mTime[1].trim()}${txt.endsWith(".") ? "." : ""}`;
      timeMoves++;
    }
    return txt;
  }).join("");
  return {
    text: restoreFacts(out, locked),
    stats: `${flips} inversion${flips > 1 ? "s" : ""} acteur/action, ${clefts} présentatif${clefts > 1 ? "s" : ""} réduit${clefts > 1 ? "s" : ""}, ${timeMoves} complément${timeMoves > 1 ? "s" : ""} déplacé${timeMoves > 1 ? "s" : ""}`,
    swaps: flips + clefts + timeMoves, engine: "structure",
  };
}

// ----- Pipeline 4 : blend -----
export function engineBlend(input: string): EngineResult {
  const { t, locked } = protectFacts(input);
  let picked = 0;
  const out = splitSentences(t).map((s) => {
    if (lockSpans(s)) return s;
    const cands = [engineSyn(s).text, engineRhythm(s).text, engineStructure(s).text];
    const baseScore = detectAiText(s).segments[0]?.ai_assistance_score ?? 1;
    let bestText = s, bestScore = baseScore, bestName = "original";
    for (const [name, c] of [["synonymes", cands[0]], ["rythme", cands[1]], ["structure", cands[2]]] as const) {
      const sc = detectAiText(c).segments[0]?.ai_assistance_score ?? 1;
      if (sc < bestScore) { bestScore = sc; bestText = c; bestName = name; }
    }
    if (bestName !== "original") picked++;
    return bestText;
  }).join("");
  return { text: restoreFacts(out, locked), stats: `${picked} phrase${picked > 1 ? "s" : ""} améliorée${picked > 1 ? "s" : ""} par sélection du meilleur candidat`, swaps: picked, engine: "blend" };
}

// ----- Orchestrateur -----
export function runEngine(input: string, engine: string): EngineResult & { signal?: number } {
  if (engine === "syn") return engineSyn(input);
  if (engine === "rhythm") return engineRhythm(input);
  if (engine === "structure") return engineStructure(input);
  if (engine === "blend") return engineBlend(input);
  const cands: [string, EngineResult][] = [
    ["Synonymes", engineSyn(input)], ["Rythme", engineRhythm(input)],
    ["Structure", engineStructure(input)], ["Blend", engineBlend(input)],
  ];
  let best = cands[0][1], bestScore = Infinity, bestName = "Synonymes";
  for (const [name, c] of cands) {
    const score = weightedAISignal(detectAiText(c.text));
    if (score < bestScore) { bestScore = score; best = c; bestName = name; }
  }
  return { ...best, stats: `${best.stats} — moteur retenu : ${bestName} (signal IA le plus bas)`, signal: +bestScore.toFixed(3) };
}

// ----- AutoHumanizer -----
export interface AutoHumanizeDiff {
  before: string;
  after: string;
  oldLabel: string;
  oldScore: number;
  newScore: number;
}

export interface AutoHumanizeReport {
  beforeSignal: number;
  afterSignal: number;
  delta: number;
  rewrittenCount: number;
  diffs: AutoHumanizeDiff[];
  humanSegmentsUntouched: number;
  predictionBefore: string;
  predictionAfter: string;
}

export interface AutoHumanizeResult {
  text: string;
  report: AutoHumanizeReport;
  after: DetectionResult;
}

export function autoHumanize(text: string): AutoHumanizeResult {
  const before = detectAiText(text);
  const diffs: AutoHumanizeDiff[] = [];
  const segs = before.segments;
  const sentences = splitSentences(text);
  const out = sentences.map((s, i) => {
    const seg = segs[i];
    if (!seg || seg.label === "Human") return s;
    let bestText = s, bestScore = seg.ai_assistance_score;
    for (const c of [engineSyn(s).text, engineRhythm(s).text, engineStructure(s).text]) {
      const sc = detectAiText(c).segments[0];
      if (sc && sc.ai_assistance_score < bestScore) { bestScore = sc.ai_assistance_score; bestText = c; }
    }
    if (bestText !== s) {
      diffs.push({ before: s.trim(), after: bestText.trim(), oldLabel: seg.label, oldScore: seg.ai_assistance_score, newScore: bestScore });
    }
    return bestText;
  }).join("");

  const after = detectAiText(out);
  const beforeMean = Math.round(meanAIScore(before) * 100);
  const afterMean = Math.round(meanAIScore(after) * 100);
  return {
    text: out,
    report: {
      beforeSignal: beforeMean,
      afterSignal: afterMean,
      delta: beforeMean - afterMean,
      rewrittenCount: diffs.length,
      diffs,
      humanSegmentsUntouched: before.segments.filter((s) => s.label === "Human").length,
      predictionBefore: before.prediction_short,
      predictionAfter: after.prediction_short,
    },
    after,
  };
}

// ----- Paraphrase (compatibilité existante) -----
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
// ════════════════════════════════════════════════════════════════
// Phase 3 : citations (6 styles) + générateur d'essai + Crossref optionnel
// ════════════════════════════════════════════════════════════════

export interface Source {
  author: string;
  year: string | number;
  title: string;
  container?: string;
  publisher?: string;
  doi?: string;
  url?: string;
  type?: string;
}

export const STYLES = ["APA", "MLA", "Chicago", "Harvard", "IEEE", "Vancouver"] as const;
export type Style = (typeof STYLES)[number];

export function formatCitation(src: Source, style: Style): string {
  const a = src.author, y = src.year, ti = src.title;
  const c = src.container || src.publisher || "n.p.";
  const doi = src.doi ? ` https://doi.org/${src.doi}` : "";
  switch (style) {
    case "APA": return `${a} (${y}). ${ti}. ${c}.${doi}`;
    case "MLA": return `${a}. “${ti}.” ${c}, ${y}.${doi}`;
    case "Chicago": return `${a}. ${y}. “${ti}.” ${c}.${doi}`;
    case "Harvard": return `${a} (${y}) ‘${ti}’, ${c}.${doi}`;
    case "IEEE": return `[${y}] ${a}, “${ti},” ${c}.${doi}`;
    case "Vancouver": return `${a}. ${ti}. ${c}; ${y}.${doi}`;
  }
}

export function formatAllStyles(src: Source): Record<Style, string> {
  return Object.fromEntries(STYLES.map((s) => [s, formatCitation(src, s)])) as Record<Style, string>;
}

const TYPE_FR: Record<string, string> = {
  "journal-article": "Article de revue",
  "book-chapter": "Chapitre de livre",
  book: "Livre",
  "proceedings-article": "Article de conférence",
  report: "Rapport",
  "posted-content": "Prépublication",
  "peer-review": "Évaluation par les pairs",
  component: "Composant",
  dataset: "Jeu de données",
};

export function crossrefToSource(item: any): Source & { typeFR: string } {
  const authors = Array.isArray(item.author) && item.author.length
    ? item.author.map((a: any) => [a.family, a.given].filter(Boolean).join(", ")).join(" & ")
    : "Auteur inconnu";
  const year = item.issued?.["date-parts"]?.[0]?.[0] ?? "s.d.";
  const title = Array.isArray(item.title) && item.title[0] ? item.title[0] : "Titre inconnu";
  const container = Array.isArray(item["container-title"]) && item["container-title"][0]
    ? item["container-title"][0]
    : (item.publisher ?? "");
  return {
    author: authors,
    year: String(year),
    title,
    container,
    publisher: item.publisher ?? "",
    doi: item.DOI ?? undefined,
    url: item.URL ?? undefined,
    type: item.type ?? "",
    typeFR: TYPE_FR[item.type] ?? "Autre",
  };
}

// Cache mémoire 15 min (polite pool Crossref).
const _crossrefCache = new Map<string, { at: number; data: (Source & { typeFR: string })[] }>();
const CROSSREF_TTL = 15 * 60 * 1000;

export async function searchWorks(query: string, rows = 5): Promise<(Source & { typeFR: string })[]> {
  const q = query.trim().slice(0, 200);
  if (!q) return [];
  const key = `${q}::${rows}`;
  const hit = _crossrefCache.get(key);
  if (hit && Date.now() - hit.at < CROSSREF_TTL) return hit.data;

  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=${rows}` +
    `&select=DOI,title,author,issued,container-title,publisher,type,URL`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "EssayLab/1.0 (educational; mailto:essaylab@example.org)", Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
    const json: any = await res.json();
    const items = json?.message?.items ?? [];
    const data = items.map(crossrefToSource).filter((s: Source) => s.title !== "Titre inconnu");
    _crossrefCache.set(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export const DEMO_SOURCES = (topic: string): Source[] => [
  { author: "Dupont, Marie", year: 2024, title: `${topic.charAt(0).toUpperCase() + topic.slice(1)} : enjeux et perspectives`, container: "Revue des Sciences de l'Éducation", type: "Article de revue" },
  { author: "Martin, Jean & Lefèvre, Sophie", year: 2023, title: `Comprendre ${topic.toLowerCase()} dans le contexte actuel`, container: "Éditions Universitaires", type: "Livre" },
  { author: "Bernard, Karim", year: 2024, title: `Étude empirique sur ${topic.toLowerCase()}`, container: "Journal de Recherche Appliquée", type: "Article de revue" },
  { author: "Moreau, Claire", year: 2022, title: `${topic.charAt(0).toUpperCase() + topic.slice(1)} : revue de littérature`, container: "Rapport de recherche", type: "Rapport" },
];

export interface OutlineItem { title: string; desc: string; }

export function buildOutline(topic: string, type: string): OutlineItem[] {
  return [
    { title: "Introduction", desc: `Présentation du sujet : ${topic}. Problématique et annonce du plan.` },
    { title: "Partie 1 — Contexte et définitions", desc: `Définir les concepts clés liés à ${topic.toLowerCase()} et situer le débat.` },
    { title: "Partie 2 — Analyse et arguments", desc: "Développer les arguments principaux, avec exemples et données." },
    { title: "Partie 3 — Limites et perspectives", desc: "Discuter les limites, contre-arguments et pistes futures." },
    { title: "Conclusion", desc: "Synthèse, réponse à la problématique et ouverture." },
  ];
}

export function buildEssay(topic: string): string {
  const t = topic || "le sujet étudié";
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const lc = (s: string) => s.toLowerCase();
  const intro = `Introduction\n\n${cap(t)} constitue un sujet central dans le débat actuel. Ce travail vise à analyser le sujet de manière structurée et documentée. La problématique qui se pose est la suivante : dans quelle mesure ${lc(t)} influence-t-il les pratiques et les résultats observés ? Pour répondre, nous définirons d'abord le contexte, puis nous analyserons les arguments principaux avant d'envisager les limites et les perspectives. [1]`;
  const p1 = `1. Contexte et définitions\n\nPour comprendre ${lc(t)}, il est nécessaire de clarifier les termes employés. Le contexte actuel est marqué par une évolution rapide, qui rend l'analyse d'autant plus importante. Les travaux récents montrent que ${lc(t)} ne peut être réduit à une seule dimension : il recouvre des enjeux à la fois pratiques, théoriques et sociaux. [2] Cette clarification permet de poser des bases solides pour la suite de l'analyse.`;
  const p2 = `2. Analyse et arguments\n\nL'analyse révèle plusieurs arguments convergents. D'une part, ${lc(t)} présente des avantages mesurables, notamment en termes d'efficacité et d'accessibilité. D'autre part, il soulève des questions de qualité, d'équité et de durabilité qui méritent une attention particulière. Les études empiriques confirment que les effets observés varient selon les contextes, ce qui invite à une approche nuancée plutôt qu'à un jugement définitif. [3]`;
  const p3 = `3. Limites et perspectives\n\nToutefois, cette analyse comporte des limites. Les données disponibles restent partielles et les résultats peuvent dépendre des méthodes employées. Il serait donc imprudent de généraliser sans précaution. Néanmoins, les perspectives ouvertes par ${lc(t)} sont prometteuses : une recherche plus approfondie, des données plus robustes et une évaluation continue permettront d'affiner notre compréhension. [4]`;
  const concl = `Conclusion\n\nEn conclusion, ${lc(t)} apparaît comme un sujet complexe et évolutif. L'analyse menée montre que ses effets sont réels mais contextuels, et que seule une approche rigoureuse et documentée permet d'en tirer des conclusions fiables. Ce travail ouvre la voie à de futures recherches et invite à poursuivre la réflexion de manière critique et constructive.`;
  return [intro, p1, p2, p3, concl].join("\n\n");
}

export interface EssayResult {
  outline: OutlineItem[];
  essay: string;
  stats: { words: number; paragraphs: number; readTime: string };
  sources: (Source & { typeFR?: string })[];
  bibliography: string;
  sourceMode: "crossref" | "demo";
}

export async function generateEssay(opts: {
  topic: string;
  type: string;
  length: string;
  tone: string;
  style: Style;
  useCrossref: boolean;
}): Promise<EssayResult> {
  const outline = buildOutline(opts.topic, opts.type);
  const essay = buildEssay(opts.topic);

  let sources: (Source & { typeFR?: string })[] = [];
  let sourceMode: "crossref" | "demo" = "demo";
  if (opts.useCrossref) {
    sources = await searchWorks(opts.topic, 4);
    if (sources.length >= 2) sourceMode = "crossref";
    else sources = [];
  }
  if (!sources.length) sources = DEMO_SOURCES(opts.topic);

  const bibliography = sources.map((s, i) => `[${i + 1}] ${formatCitation(s, opts.style)}`).join("\n\n");
  const words = essay.split(/\s+/).filter(Boolean).length;
  return {
    outline, essay,
    stats: { words, paragraphs: 5, readTime: `${Math.max(1, Math.round(words / 200))} min` },
    sources, bibliography, sourceMode,
  };
}
