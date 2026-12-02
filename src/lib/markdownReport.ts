/**
 * Markdown Report Export — Lot EXP.
 *
 * Génère un rapport Markdown structuré avec tableaux natifs,
 * sections détaillées et métadonnées complètes.
 */
// @ts-nocheck

// 


import type { AIAnalysisResult } from "./textAnalysis";
import type { HumanizeStats } from "./humanizer";
import { escapeHtml, downloadBlob } from "./utils";

// ── Helpers ──

function mdTable(headers: string[], rows: string[][]): string {
  const h = "| " + headers.join(" | ") + " |";
  const sep = "| " + headers.map(() => "---").join(" | ") + " |";
  const body = rows.map((r) => "| " + r.join(" | ") + " |").join("\n");
  return h + "\n" + sep + "\n" + body;
}

function detectLanguage(text: string): "fr" | "en" | "mixte" {
  const frMarkers = (text.match(/\b(le|la|les|de|des|du|un|une|et|est|en|que|qui|dans|pour|pas|sur|ce|il|ne|se|plus|par|je)\b/gi) || []).length;
  const enMarkers = (text.match(/\b(the|is|and|of|to|in|it|that|was|for|on|are|with|as|this|be|at|have|from|or)\b/gi) || []).length;
  const total = frMarkers + enMarkers;
  if (total === 0) return "fr";
  if (frMarkers / total > 0.6) return "fr";
  if (enMarkers / total > 0.6) return "en";
  return "mixte";
}

function verdictFromScore(score: number): string {
  if (score >= 70) return "Probablement généré par IA";
  if (score >= 45) return "Partiellement compatible avec une génération IA";
  return "Compatible avec une écriture humaine";
}

function statusFromValue(val: number): string {
  if (val >= 70) return "Suspect";
  if (val >= 45) return "Ambigu";
  return "Naturel";
}

// ── Main Export ──

export function exportReportMarkdown(analysis: AIAnalysisResult, text: string, humanize?: HumanizeStats | null): string {
  const H1 = "# ";
  const H2 = "## ";
  const H3 = "### ";

  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim());
  const language = detectLanguage(text);
  const generatedAt = new Date().toLocaleString("fr-FR");
  const version = "3.0";
  const verdict = verdictFromScore(analysis.score);

  // ── Header ──
  let md = H1 + "Rapport scientifique d'analyse IA\n\n";
  md += "> **UnRobot v" + version + "** | " + generatedAt + " | " + words.length + " mots | " + sentences.length + " phrases | " + text.length + " car. | Langue : " + language.toUpperCase() + "\n\n";
  md += "> Traitement **local** — vos textes ne quittent pas votre machine (passerelle LLM uniquement si vous l'activez).\n\n";
  md += "---\n\n";

  // ── Executive Summary ──
  md += H2 + "Résumé exécutif\n\n";
  md += "Le texte analysé (" + words.length + " mots) est **" + verdict + "** avec un score composite de **" + analysis.score + "%**.\n\n";
  md += "- **Classification** : " + escapeHtml(analysis.classificationLabel) + "\n";
  md += "- **Motifs IA** : " + analysis.patternCount + " détecté(s)\n";
  if (analysis.humanizationDetection) {
    md += "- **Probabilité d'humanisation** : " + analysis.humanizationDetection.humanizationProbability + "%\n";
  }
  md += "\n";

  // ── Global scores table ──
  md += H2 + "Scores globaux et détaillés\n\n";
  md += "**Verdict** : " + verdict + "\n\n";

  const metrics: [string, number][] = [
    ["Détection IA (composite)", analysis.score],
    ["Humanisation", analysis.humanizationScore],
    ["Score SUCKS (qualité)", analysis.sucksScore],
    ["Burstiness (rythme)", analysis.burstinessScore],
    ["Transitions (connecteurs)", analysis.transitionScore],
    ["Perfection (lisse)", analysis.perfectionScore],
    ["Voix générique", analysis.voiceScore],
    ["Vocabulaire (TTR)", analysis.vocabularyScore],
    ["Profondeur (concret)", analysis.depthScore],
    ["Structure IA", analysis.structureScore],
    ["Répétition sémantique", analysis.semanticRepetitionScore],
    ["Personnalisation", analysis.personalizationScore],
    ["Paraphrase IA", analysis.paraphraseScore],
    ["Style LLM", analysis.styleScore],
    ["Équilibre paragraphes", analysis.paragraphBalanceScore],
    ["Entropie lexicale", analysis.entropyScore],
    ["Ratio de compression", analysis.compressionRatioScore],
    ["Loi de Zipf", analysis.zipfScore],
    ["Voix passive", analysis.passiveVoiceScore],
    ["Perplexité", analysis.perplexityScore],
    ["Score Forensique", analysis.forensicsScore],
  ];

  md += mdTable(["Module", "Score", "Statut"], metrics.map(function (item) {
    return [item[0], item[1] + "%", statusFromValue(item[1])];
  }));
  md += "\n";

  // ── Forensics ──
  if (analysis.forensics && analysis.forensics.indicators.length > 0) {
    var f = analysis.forensics;
    md += H2 + "Analyse forensique\n\n";
    md += "Score forensique : **" + f.score + "%** (seuil : " + f.threshold + "%) — " + f.triggeredCount + " indicateur(s) déclenché(s) sur " + f.indicators.length + ".\n\n";

    if (f.triggered.length > 0) {
      md += H3 + "Indicateurs déclenchés\n\n";
      md += mdTable(
        ["Indicateur", "Valeur", "Seuil", "Statut"],
        f.triggered.map(function (ind) {
          return [
            escapeHtml(ind.label),
            String(ind.value),
            String(ind.threshold),
            ind.value >= ind.threshold ? "DÉCLENCHÉ" : "OK",
          ];
        }),
      );
      md += "\n";
    }
  }

  // ── Humanization Detection ──
  if (analysis.humanizationDetection) {
    var hd = analysis.humanizationDetection;
    md += H2 + "Détection d'humanisation\n\n";
    md += "Probabilité : **" + hd.humanizationProbability + "%** — Classification : **" + escapeHtml(hd.classificationLabel) + "**\n\n";

    var hdMetrics: [string, number][] = [
      ["AWPA-39 Variation syntaxique", hd.syntacticVariationScore],
      ["AWPA-40 Diversité lexicale", hd.lexicalDiversityScore],
      ["AWPA-41 Rythme des phrases", hd.sentenceRhythmScore],
      ["AWPA-42 Variance des paragraphes", hd.paragraphVarianceScore],
      ["AWPA-43 Densité phrases IA", hd.aiPhraseDensity],
      ["AWPA-44 Surutilisation connecteurs", hd.connectorOveruseScore],
      ["AWPA-45 Préservation sémantique", hd.semanticPreservationScore],
      ["AWPA-46 Variation de ton", hd.toneVariationScore],
      ["AWPA-47 Marqueurs personnels forcés", hd.personalMarkerScore],
      ["AWPA-48 Nuances humaines", hd.humanNuanceScore],
      ["AWPA-49 Randomisation de structure", hd.structureRandomnessScore],
      ["AWPA-50 Probabilité d'humanisation", hd.humanizationLikelihood],
    ];

    md += mdTable(["Sous-score", "Valeur", "Statut"], hdMetrics.map(function (item) {
      return [item[0], item[1] + "%", statusFromValue(item[1])];
    }));
    md += "\n";
    md += "> **Note** : pour AWPA-45 (Préservation sémantique) et AWPA-48 (Nuances humaines), un score élevé est un bon signe.\n\n";
  }

  // ── Style Fingerprint ──
  md += H2 + "Empreinte de style\n\n";
  var fp = analysis.styleFingerprint;
  md += mdTable(["Indicateur", "Valeur", "Référence humaine"], [
    ["Longueur moy. phrases", fp.sentenceLength + " mots", "15-25 mots"],
    ["Densité lexicale (TTR)", (fp.vocabularyDensity * 100).toFixed(1) + "%", "50-70%"],
    ["Taux de connecteurs", fp.connectorRate.toFixed(4), "< 0.03"],
    ["Taux de répétition", (fp.repetitionRate * 100).toFixed(1) + "%", "< 15%"],
    ["Complexité (long. moy. mots)", fp.complexity + " car.", "4.5-5.5 car."],
    ["Marques personnelles", fp.personalMarkers.toFixed(3) + " / phrase", "> 0.5"],
  ]);
  md += "\n";

  // ── Issues ──
  if (analysis.details.length > 0) {
    md += H2 + "Problèmes détectés\n\n";
    md += mdTable(
      ["N°", "Catégorie", "Sévérité", "Problème"],
      analysis.details.map(function (d, i) {
        var sev = d.severity === "high" ? "Critique" : d.severity === "medium" ? "Modéré" : "Mineur";
        return [String(i + 1), escapeHtml(d.category), sev, escapeHtml(d.issue)];
      }),
    );
    md += "\n";
  }

  // ── Recommendations ──
  var recs = analysis.details.filter(function (d) { return d.issue && d.recommendation; });
  if (recs.length > 0) {
    md += H2 + "Recommandations\n\n";
    recs.forEach(function (d, i) {
      md += (i + 1) + ". **" + escapeHtml(d.category) + "** : " + escapeHtml(d.recommendation!) + "\n";
      if (d.expectedGain) md += "   - Gain attendu : " + escapeHtml(d.expectedGain) + "\n";
    });
    md += "\n";
  }

  // ── Humanization stats ──
  if (humanize) {
    md += H2 + "Humanisation\n\n";
    var delta = humanize.scoreAfter - humanize.scoreBefore;
    var deltaStr = delta > 0 ? "-" + delta + " pts" : delta < 0 ? "+" + Math.abs(delta) + " pts" : "0";
    md += mdTable(["Paramètre", "Valeur"], [
      ["Score avant", humanize.scoreBefore + "%"],
      ["Score après", humanize.scoreAfter + "%"],
      ["Delta", deltaStr],
      ["Mode", humanize.mode],
      ["Intensité", humanize.intensity],
      ["Passes", String(humanize.passes)],
      ["Modifications", String(humanize.modificationsCount)],
      ["Gauge tricolore", humanize.humanScoreTriColor],
      ["Fidélité sémantique", humanize.semanticFidelity + "%"],
      ["Entropie LZW", humanize.zipPyEntropy + "/100"],
      ["Variation de mots", (humanize.wordDelta > 0 ? "+" : "") + humanize.wordDelta],
      ["5-grammes cassés", String(humanize.fiveGramBreakage)],
    ]);
    md += "\n";
  }

  // ── Appendix ──
  md += H2 + "Annexe\n\n";
  md += mdTable(
    ["Module", "Score"],
    metrics.map(function (item) { return [item[0], String(item[1])]; }),
  );
  md += "\n\n---\n*Rapport généré le " + generatedAt + " par UnRobot v" + version + " — Analyse locale (vos textes restent sur votre machine)*\n";

  return md;
}

/** Télécharge le rapport Markdown sous forme de fichier .md. */
export function downloadMarkdownReport(analysis: AIAnalysisResult, text: string, humanize?: HumanizeStats | null): void {
  var md = exportReportMarkdown(analysis, text, humanize);
  var blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  downloadBlob(blob, "rapport-scientifique-unrobot-" + Date.now() + ".md");
}