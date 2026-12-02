/**
 * modRetrievalComposition.ts — Retrieval vs Composition Analyzer
 *
 * Évalue le type de contenu produit par un texte :
 * - Retrieval : le texte semble rappeler/mémoriser des faits (haute factualité, citations, références)
 * - Composition : le texte semble composer/générer du contenu original (plus créatif, transformateur)
 *
 * L'IA générée tend vers un mix retrieval+composition très régulier,
 * tandis que l'écriture humaine a un profil plus variable.
 *
 * Produit : retrievalScore (0-100), compositionScore (0-100), et un commentaire.
 */

import { splitSentences } from "./utils";

// ── Types ──

export interface RetrievalCompositionResult {
  retrievalScore: number;   // 0-100, plus élevé = plus retrieval/mémorisation
  compositionScore: number; // 0-100, plus élevé = plus composition/création
  ratio: number;            // retrieval / (retrieval + composition), 0.5 = équilibré
  signals: RetrievalCompositionSignal[];
  comment: string;
}

export interface RetrievalCompositionSignal {
  type: "retrieval" | "composition";
  label: string;
  value: number;
  weight: number;
  explanation: string;
}

// ── Helpers ──

/** FR + EN specific numbers, dates, proper nouns */
function countFactualMarkers(text: string): number {
  let count = 0;

  // Numbers with units (%, $, millions, etc.)
  const numbersWithUnits = text.match(/\d+[\s]?(%|millions?|milliards?|milliards?|dollars?|euros?|€|\$|km|kg|tonnes?|ans|siècles?|personnes?)/gi);
  count += (numbersWithUnits?.length ?? 0) * 2;

  // Dates
  const dates = text.match(/\b\d{1,2}\s*(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/gi);
  count += (dates?.length ?? 0) * 2;

  // Years (4 digits)
  const years = text.match(/\b(19|20)\d{2}\b/g);
  count += (years?.length ?? 0) * 1;

  // Proper nouns (capitalized words not at sentence start)
  const sentences = splitSentences(text);
  for (const sent of sentences) {
    const words = sent.trim().split(/\s+/);
    for (let i = 1; i < words.length; i++) { // skip first word
      if (/^[A-Z][a-z]{2,}/.test(words[i])) {
        count += 1;
      }
    }
  }

  // Quotes/citations
  const quotes = text.match(/[""][^""]+[""]|«[^»]+»/g);
  count += (quotes?.length ?? 0) * 2;

  return count;
}

/** Connecteurs logiques (indicate structured/retrieved argumentation) */
function countLogicalConnectors(text: string): number {
  const connectors = [
    "en effet", "par conséquent", "néanmoins", "toutefois", "cependant",
    "par ailleurs", "en outre", "de plus", "en revanche", "d'une part",
    "d'autre part", "ainsi", "donc", "parce que", "puisque",
    "however", "therefore", "moreover", "furthermore", "nevertheless",
    "consequently", "in addition", "on the other hand", "as a result",
    "فيمكن القول", "من جهة أخرى", "علاوة على ذلك", "بناءً على",
  ];

  const lower = text.toLowerCase();
  let count = 0;
  for (const conn of connectors) {
    const regex = new RegExp(conn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const matches = lower.match(regex);
    if (matches) count += matches.length;
  }
  return count;
}

/** Creative/transformative language markers */
function countCreativeMarkers(text: string): number {
  let count = 0;

  // Metaphors/similes
  const metaphors = text.match(/\b(comme|tel|semblable|pareil|genre|manner of|sort of|kind of|犹如|仿佛)\b/gi);
  count += (metaphors?.length ?? 0);

  // First person (subjective)
  const firstPerson = text.match(/\b(je|j'|nous|mon|ma|mes|notre|nos|i|my|we|our|أنا|نحن|لي|لنا)\b/gi);
  count += (firstPerson?.length ?? 0) * 0.5;

  // Emotional words
  const emotional = text.match(/\b(étonnant|fascinant|frustrant|passionnant|étonnamment|incroyablement|surprenant|amazing|fascinating|incredible|surprising|رائع|مدهش|مثير)\b/gi);
  count += (emotional?.length ?? 0) * 2;

  // Exclamations and questions
  const exclQuestions = text.match(/[!?؟]+/g);
  count += (exclQuestions?.length ?? 0) * 1.5;

  // Imperatives (commands, suggestions)
  const imperatives = text.match(/\b(imaginez|prenons|considérons|notons|supposons|imagine|let's|consider|suppose|تخيل|لنفرض)\b/gi);
  count += (imperatives?.length ?? 0) * 2;

  return count;
}

/** Sentence-level analysis: variation in structure indicates composition */
function computeStructuralVariation(text: string): number {
  const sentences = splitSentences(text);
  if (sentences.length < 3) return 50;

  // Measure variety of sentence openings
  const openings = sentences.map(s => {
    const words = s.trim().split(/\s+/);
    return words.length > 0 ? words[0].toLowerCase().slice(0, 6) : "";
  });

  const uniqueOpenings = new Set(openings).size;
  const openingVariety = openings.length > 0 ? uniqueOpenings / openings.length : 0;

  // Measure variety of sentence lengths (in buckets)
  const lengthBuckets = sentences.map(s => {
    const wc = s.trim().split(/\s+/).length;
    if (wc <= 8) return "short";
    if (wc <= 15) return "medium";
    return "long";
  });
  const uniqueBuckets = new Set(lengthBuckets).size;
  const bucketVariety = Math.min(1, uniqueBuckets / 3);

  // High variety = more composition
  return (openingVariety * 0.6 + bucketVariety * 0.4) * 100;
}

/** Vocabulary sophistication: diverse vocabulary = more composition */
function computeVocabularySophistication(text: string): number {
  const words: string[] = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ']+\b/g) || [];
  if (words.length < 20) return 50;

  const unique = new Set(words);
  const ttr = unique.size / words.length;

  // Average word length (longer words = more sophisticated)
  const avgLen = words.reduce((s, w) => s + w.length, 0) / words.length;

  // Rare words (appearing only once)
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  const hapax = Array.from(freq.values()).filter(v => v === 1).length;
  const hapaxRatio = hapax / words.length;

  // Combined sophistication score
  const sophistication = Math.min(100, (
    Math.min(ttr, 0.7) / 0.7 * 30 +
    Math.min(avgLen, 7) / 7 * 30 +
    Math.min(hapaxRatio, 0.5) / 0.5 * 40
  ));

  return sophistication;
}

// ── API publique ──

/**
 * Analyze whether a text relies more on retrieval (recall of facts) or
 * composition (creative generation/transformative writing).
 */
export function analyzeRetrievalComposition(text: string): RetrievalCompositionResult {
  if (!text.trim() || text.length < 100) {
    return {
      retrievalScore: 50, compositionScore: 50, ratio: 0.5,
      signals: [],
      comment: "Texte trop court pour l'analyse retrieval/composition.",
    };
  }

  const signals: RetrievalCompositionSignal[] = [];
  const words = text.split(/\s+/).length;

  // 1. Factual markers → retrieval
  const factualCount = countFactualMarkers(text);
  const factualDensity = words > 0 ? factualCount / words * 100 : 0;
  const retrievalFromFacts = Math.min(100, factualDensity * 8);
  signals.push({
    type: "retrieval",
    label: "Marqueurs factuels",
    value: factualCount,
    weight: 0.25,
    explanation: `Nombres, dates, noms propres, citations: ${factualCount} marqueurs (densité ${(factualDensity).toFixed(2)}%)`,
  });

  // 2. Logical connectors → retrieval (structured argumentation)
  const connectorCount = countLogicalConnectors(text);
  const connectorDensity = words > 0 ? connectorCount / words * 100 : 0;
  const retrievalFromConnectors = Math.min(100, connectorDensity * 12);
  signals.push({
    type: "retrieval",
    label: "Connecteurs logiques",
    value: connectorCount,
    weight: 0.20,
    explanation: `${connectorCount} connecteurs logiques (densité ${(connectorDensity).toFixed(2)}%)`,
  });

  // 3. Creative markers → composition
  const creativeCount = countCreativeMarkers(text);
  const creativeDensity = words > 0 ? creativeCount / words * 100 : 0;
  const compositionFromCreativity = Math.min(100, creativeDensity * 15);
  signals.push({
    type: "composition",
    label: "Marqueurs créatifs",
    value: creativeCount,
    weight: 0.20,
    explanation: `Métaphores, 1ère personne, émotions, exclamations: ${creativeCount.toFixed(1)} marqueurs`,
  });

  // 4. Structural variation → composition
  const structuralVar = computeStructuralVariation(text);
  signals.push({
    type: "composition",
    label: "Variation structurelle",
    value: structuralVar,
    weight: 0.20,
    explanation: `Diversité des ouvertures de phrases et des longueurs: ${structuralVar.toFixed(1)}%`,
  });

  // 5. Vocabulary sophistication → composition
  const vocabSoph = computeVocabularySophistication(text);
  signals.push({
    type: "composition",
    label: "Sophistication lexicale",
    value: vocabSoph,
    weight: 0.15,
    explanation: `TTR, longueur moyenne des mots, hapax: ${vocabSoph.toFixed(1)}%`,
  });

  // Compute weighted scores
  let retrievalSum = 0;
  let retrievalWeight = 0;
  let compositionSum = 0;
  let compositionWeight = 0;

  for (const s of signals) {
    if (s.type === "retrieval") {
      retrievalSum += s.value * s.weight;
      retrievalWeight += s.weight;
    } else {
      compositionSum += s.value * s.weight;
      compositionWeight += s.weight;
    }
  }

  // Les comptes factuels bruts peuvent peser bien plus que 100 dans la moyenne
  // pondérée : on plafonne donc le score final sur l'échelle 0-100.
  const retrievalScore = retrievalWeight > 0
    ? Math.max(0, Math.min(100, Math.round(retrievalSum / retrievalWeight)))
    : 50;
  const compositionScore = compositionWeight > 0
    ? Math.max(0, Math.min(100, Math.round(compositionSum / compositionWeight)))
    : 50;
  const total = retrievalScore + compositionScore;
  const ratio = total > 0 ? retrievalScore / total : 0.5;

  // Generate comment
  let comment: string;
  if (ratio > 0.65) {
    comment = `Texte à dominante retrieval (${(ratio * 100).toFixed(0)}%) — principalement factuel et structuré. Peut indiquer un texte informatif ou de la mémorisation de faits par l'IA.`;
  } else if (ratio < 0.35) {
    comment = `Texte à dominante composition (${((1 - ratio) * 100).toFixed(0)}%) — créatif et transformateur. Suggère une écriture personnelle ou un contenu généré de manière plus inventive.`;
  } else {
    comment = `Texte équilibré entre retrieval et composition (ratio ${(ratio * 100).toFixed(0)}%). Profil mixte typique d'un contenu éditorial ou analytique.`;
  }

  return { retrievalScore, compositionScore, ratio, signals, comment };
}

// ── AnalysisModule wrapper (observation-only) ──────────────────────

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

export const modRetrievalComposition: AnalysisModule = {
  id: "retrievalComposition",
  label: "Retrieval vs Composition",
  weight: 0,
  execute(_text: string, _ctx: AnalysisContext): AnalysisModuleResult {
    const result = analyzeRetrievalComposition(_text);
    return {
      score: Math.round(result.retrievalScore * 0.5 + result.compositionScore * 0.5),
      data: {
        retrievalScore: result.retrievalScore,
        compositionScore: result.compositionScore,
        ratio: Math.round(result.ratio * 1000) / 1000,
        comment: result.comment,
      },
    };
  },
};