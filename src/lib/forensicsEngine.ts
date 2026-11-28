/**
 * Forensics Engine — Analyse forensique avancée du texte.
 *
 * Calcule 8 indicateurs forensiques complémentaires aux 17 modules existants.
 * Chaque indicateur mesure un signal subtil que les LLMs produisent
 * de manière caractéristique : uniformité rythmique, pauvreté des débuts
 * de phrase, traces d'outils d'humanisation, etc.
 *
 * Toute la config (seuils, poids, params) provient du LIC.
 *
 * Sprint 9 — PR2.
 */

import { splitSentences } from "./utils";
import { knowledge } from "./knowledge/registry";
import type { ForensicIndicator, ForensicIndicatorConfig } from "./knowledge/types";

// ── Helpers statistiques purs ──────────────────────────────────────────

function cv(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

function clamp100(n: number): number {
  return Math.round(Math.max(0, Math.min(100, n)));
}

// ── Indicateurs individuels ────────────────────────────────────────────

/** #1 Uniformité de la ponctuation (régularité anormale des virgules). */
function computePunctuationUniformity(text: string, sentences: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.punctuationUniformity;
  const commaCounts = sentences.map((s) => (s.match(/,/g) || []).length);
  const totalCommas = commaCounts.reduce((a, b) => a + b, 0);
  const avgCommas = totalCommas / Math.max(1, sentences.length);
  const commaCV = cv(commaCounts);

  const diversityScore = 100 - clamp100(commaCV * 300);
  const hasRarePunct = /[!?;:—–].{0,20}[!?;:—–]/.test(text) ? 0 : 20;
  const avgPenalty = avgCommas > 1.5 && avgCommas < 3 ? 15 : 0;

  const value = clamp100(diversityScore * 0.5 + hasRarePunct + avgPenalty);
  const triggered = value >= cfg.threshold;

  return {
    id: "punctuationUniformity", category: "punctuation",
    label: "Uniformité de la ponctuation", value, threshold: cfg.threshold,
    description: "Mesure la régularité de l'utilisation de la ponctuation. Les LLMs tendent à utiliser les virgules de façon très uniforme.",
    explanation: triggered ? `CV des virgules/phrase : ${(commaCV * 100).toFixed(1)}%, moy. : ${avgCommas.toFixed(1)}/phrase.` : undefined,
  };
}

/** #2 Diversité des débuts de phrase. */
function computeSentenceStartDiversity(sentences: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.sentenceStartDiversity;
  if (sentences.length < cfg.params.minSentences) {
    return { id: "sentenceStartDiversity", category: "structure", label: "Diversité des débuts de phrase", value: 0, threshold: cfg.threshold, description: "Mesure la diversité des premiers mots de chaque phrase." };
  }
  const openings = sentences.map((s) => s.trim().split(/\s+/)[0]?.toLowerCase() ?? "");
  const freq = new Map<string, number>();
  for (const o of openings) if (o) freq.set(o, (freq.get(o) || 0) + 1);
  const maxFreq = Math.max(...freq.values());
  const ratio = maxFreq / openings.length;
  const value = clamp100(ratio * 200);
  const triggered = value >= cfg.threshold;
  const topWord = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    id: "sentenceStartDiversity", category: "structure", label: "Diversité des débuts de phrase", value, threshold: cfg.threshold,
    description: "Les LLMs ont tendance à commencer un grand nombre de phrases par le même mot.",
    explanation: triggered ? `"${topWord?.[0]}" en début de phrase ${topWord?.[1]} fois (${(ratio * 100).toFixed(0)}%).` : undefined,
    evidence: triggered && topWord ? sentences.filter((s) => s.trim().toLowerCase().startsWith(topWord[0])).slice(0, 3) : undefined,
  };
}

/** #3 Variance de la longueur des mots. */
function computeWordLengthVariance(words: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.wordLengthVariance;
  if (words.length < 20) {
    return { id: "wordLengthVariance", category: "vocabulary", label: "Variance longueur des mots", value: 0, threshold: cfg.threshold, description: "Mesure la variabilité de la longueur des mots." };
  }
  const lengths = words.map((w) => w.length);
  const actualCV = cv(lengths);
  const target = cfg.params.targetCV;
  const tolerance = cfg.params.tolerance;
  const deviation = Math.abs(actualCV - target);
  const value = clamp100(deviation < tolerance ? 0 : (deviation - tolerance) * 250);

  return {
    id: "wordLengthVariance", category: "vocabulary", label: "Variance longueur des mots", value, threshold: cfg.threshold,
    description: "Les humains utilisent une plus grande variété de longueurs de mots que les LLMs.",
    explanation: value >= cfg.threshold ? `CV des longueurs : ${(actualCV * 100).toFixed(1)}% (cible ~${(target * 100).toFixed(0)}%).` : undefined,
  };
}

/** #4 Uniformité des ouvertures de paragraphe. */
function computeParagraphOpeningUniformity(text: string): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.paragraphOpeningUniformity;
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 10);
  if (paragraphs.length < cfg.params.minParagraphs) {
    return { id: "paragraphOpeningUniformity", category: "structure", label: "Uniformité ouvertures de §", value: 0, threshold: cfg.threshold, description: "Mesure la diversité des structures d'ouverture de paragraphe." };
  }
  const patterns = paragraphs.map((p) => p.trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase());
  const freq = new Map<string, number>();
  for (const p of patterns) freq.set(p, (freq.get(p) || 0) + 1);
  const maxFreq = Math.max(...freq.values());
  const ratio = maxFreq / patterns.length;
  const value = clamp100(ratio * 200);

  return {
    id: "paragraphOpeningUniformity", category: "structure", label: "Uniformité ouvertures de §", value, threshold: cfg.threshold,
    description: "Les LLMs tendent à ouvrir les paragraphes avec des structures syntaxiques similaires.",
    explanation: value >= cfg.threshold ? `${(ratio * 100).toFixed(0)}% des § commencent par le même pattern.` : undefined,
  };
}

/** #5 Densité de conjonctions de coordination. */
function computeConjunctionDensity(text: string, words: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.conjunctionDensity;
  const re = /\b(et|mais|ou|donc|or|ni|car|cependant|pourtant|néanmoins|toutefois|par ailleurs|de plus|en outre|en effet)\b/gi;
  const matches = text.match(re) || [];
  const rate = matches.length / Math.max(1, words.length);
  const value = clamp100(rate <= cfg.params.maxRate ? 0 : rate >= cfg.params.highRate ? 100 : ((rate - cfg.params.maxRate) / (cfg.params.highRate - cfg.params.maxRate)) * 100);

  return {
    id: "conjunctionDensity", category: "vocabulary", label: "Densité de conjonctions", value, threshold: cfg.threshold,
    description: "Mesure la fréquence des connecteurs logiques. L'IA les utilise mécaniquement.",
    explanation: value >= cfg.threshold ? `${matches.length} connecteurs / ${words.length} mots (${(rate * 1000).toFixed(1)}‰).` : undefined,
  };
}

/** #6 Traces de connecteurs d'outils d'humanisation. */
function computeHumanizerConnectorTraces(text: string, words: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.humanizerConnectorTraces;
  const lists = knowledge.humanization().lists;
  const allTraces = [...lists.humanizerConnectors, ...lists.additionalConnectors];

  let count = 0;
  const found: string[] = [];
  for (const conn of allTraces) {
    const regex = new RegExp(`\\b${conn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    const matches = text.match(regex);
    if (matches) { count += matches.length; if (found.length < 4) found.push(matches[0]); }
  }
  const density = count / Math.max(1, words.length);
  const value = clamp100(density / cfg.params.densityThreshold * 50);

  return {
    id: "humanizerConnectorTraces", category: "humanization_traces", label: "Traces connecteurs humanisation", value, threshold: cfg.threshold,
    description: "Détecte les connecteurs typiques des outils d'humanisation (QuillBot, Undetectable.AI).",
    explanation: value >= cfg.threshold ? `${count} connecteurs suspects (densité : ${(density * 1000).toFixed(2)}‰).` : undefined,
    evidence: found.length > 0 ? found : undefined,
  };
}

/** #7 Clustering des longueurs de phrases. */
function computePhraseLengthClusters(sentences: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.phraseLengthClusters;
  if (sentences.length < 6) {
    return { id: "phraseLengthClusters", category: "rhythm", label: "Clustering longueurs de phrases", value: 0, threshold: cfg.threshold, description: "Détecte si les longueurs de phrases forment des clusters homogènes." };
  }
  const lengths = sentences.map((s) => s.trim().split(/\s+/).length);
  const bins = new Map<string, number>();
  for (const l of lengths) { const bin = Math.floor(l / 3) * 3; bins.set(String(bin), (bins.get(String(bin)) || 0) + 1); }
  const maxBin = Math.max(...bins.values());
  const ratio = maxBin / lengths.length;
  const value = clamp100(ratio > cfg.params.maxClusterRatio ? (ratio - cfg.params.maxClusterRatio) * 300 : 0);

  return {
    id: "phraseLengthClusters", category: "rhythm", label: "Clustering longueurs de phrases", value, threshold: cfg.threshold,
    description: "Les LLMs produisent des phrases dont les longueurs tendent à se regrouper autour de valeurs similaires.",
    explanation: value >= cfg.threshold ? `${(ratio * 100).toFixed(0)}% des phrases ont une longueur similaire.` : undefined,
  };
}

/** #8 Ratio abstrait/concret. */
function computeAbstractVsConcreteRatio(text: string, words: string[]): ForensicIndicator {
  const cfg = knowledge.forensics().indicators.abstractVsConcreteRatio;
  const abstractRe = /\b(concept|idée|notion|principe|approche|perspective|dimension|aspect|élément|facteur|contexte|cadre|ensemble|mesure|manière|façon)\b/gi;
  const abstractMatches = text.match(abstractRe) || [];
  const concreteRe = /\b\d+[\.,]?\d*\b|[A-Z][a-z]{2,}/g;
  const concreteMatches = text.match(concreteRe) || [];
  const ratio = abstractMatches.length / Math.max(1, abstractMatches.length + concreteMatches.length);
  const value = clamp100(ratio <= cfg.params.maxAbstractRatio ? 0 : (ratio - cfg.params.maxAbstractRatio) * 300);

  return {
    id: "abstractVsConcreteRatio", category: "vocabulary", label: "Ratio abstrait/concret", value, threshold: cfg.threshold,
    description: "Les textes IA contiennent un excès de termes abstraits au détriment d'exemples concrets.",
    explanation: value >= cfg.threshold ? `${abstractMatches.length} abstraits vs ${concreteMatches.length} concrets (${(ratio * 100).toFixed(0)}%).` : undefined,
  };
}

// ── API publique ────────────────────────────────────────────────────────

export interface ForensicsResult {
  score: number;
  threshold: number;
  indicators: ForensicIndicator[];
  triggered: ForensicIndicator[];
  triggeredCount: number;
}

/**
 * Exécute l'analyse forensique complète.
 * Pure, déterministe, sans dépendance réseau.
 */
export function runForensics(text: string, precomputed?: { sentences: string[]; words: string[] }): ForensicsResult {
  const config = knowledge.forensics();
  const sentences = precomputed?.sentences ?? splitSentences(text);
  const words = precomputed?.words ?? (text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/gi) || []);

  const indicators: ForensicIndicator[] = [
    computePunctuationUniformity(text, sentences),
    computeSentenceStartDiversity(sentences),
    computeWordLengthVariance(words),
    computeParagraphOpeningUniformity(text),
    computeConjunctionDensity(text, words),
    computeHumanizerConnectorTraces(text, words),
    computePhraseLengthClusters(sentences),
    computeAbstractVsConcreteRatio(text, words),
  ];

  const triggered = indicators.filter((i) => i.value >= i.threshold);
  let weightedSum = 0;
  let totalWeight = 0;
  for (const ind of triggered) {
    const w = (config.indicators[ind.id] as ForensicIndicatorConfig | undefined)?.weight ?? 0.5;
    weightedSum += ind.value * w;
    totalWeight += w;
  }
  const score = totalWeight > 0 ? clamp100(weightedSum / totalWeight) : 0;

  return { score, threshold: config.globalThreshold, indicators, triggered, triggeredCount: triggered.length };
}