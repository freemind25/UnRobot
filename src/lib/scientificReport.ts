/**
 * Scientific Report Generator — Rapport d'analyse scientifique.
 *
 * Génère un rapport structuré avec sections détaillées :
 * méthodologie, scores avancés, analyse forensique,
 * détection d'humanisation, empreinte stylistique.
 *
 * Sprint 11 — PR1.
 */

import type { AIAnalysisResult } from "./textAnalysis";
import type { HumanizeStats } from "./humanizer";
import type { ScientificReportSection, ScientificReportMeta, ForensicIndicator } from "./knowledge/types";
import { generateFixes } from "./fixEngine";
import { knowledge } from "./knowledge/registry";
import { escapeHtml } from "./utils";

function scoreColor(pct: number): string {
  for (const t of knowledge.global().colorThresholds) {
    if (pct >= t.min) return t.color;
  }
  return knowledge.global().colorThresholds[knowledge.global().colorThresholds.length - 1].color;
}

// ── Helpers ─────────────────────────────────────────────────────────────

function scoreBar(label: string, value: number, max = 100): string {
  const pct = Math.min(100, Math.max(0, value));
  const color = pct >= 70 ? "#dc2626" : pct >= 45 ? "#f59e0b" : "#16a34a";
  const w = Math.round((pct / max) * 100);
  return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:5px">
    <div style="width:200px;font-size:12px;color:#52525b;flex-shrink:0">${label}</div>
    <div style="flex:1;height:8px;background:#f4f4f5;border-radius:99px;overflow:hidden">
      <div style="height:100%;border-radius:99px;width:${w}%;background:${color}"></div>
    </div>
    <div style="width:38px;text-align:right;font-size:12px;font-weight:700;color:${color}">${value}%</div>
  </div>`;
}

function indicatorCard(ind: ForensicIndicator): string {
  const color = ind.value >= ind.threshold ? "#dc2626" : "#16a34a";
  const status = ind.value >= ind.threshold ? "SUSPECT" : "OK";
  return `<div style="border:1px solid #e4e4e7;border-radius:8px;padding:10px 14px;margin-bottom:6px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span style="font-weight:600;font-size:12px">${escapeHtml(ind.label)}</span>
      <span style="font-size:10px;font-weight:700;color:${color};padding:2px 8px;border-radius:99px;background:${color}12;border:1px solid ${color}33">${status}</span>
    </div>
    <div style="font-size:11px;color:#52525b;margin-top:4px">${escapeHtml(ind.description)}</div>
    ${ind.explanation ? `<div style="font-size:11px;color:#18181b;margin-top:4px;font-weight:500">${escapeHtml(ind.explanation)}</div>` : ""}
    ${ind.evidence?.length ? `<div style="margin-top:4px;font-size:10.5px;color:#71717a">${ind.evidence.map(e => "« " + escapeHtml(e) + " »").join(" / ")}</div>` : ""}
  </div>`;
}

// ── Sections du rapport scientifique ────────────────────────────────────

function sectionMethodology(r: AIAnalysisResult, meta: ScientificReportMeta): ScientificReportSection {
  const content = `
    <p>Ce rapport a été généré le <strong>${meta.generatedAt}</strong> par le moteur d'analyse UnRobot v${meta.version}.
    L'analyse est réalisée <strong>100% localement</strong>, sans appel à un serveur externe ni à une API cloud.</p>

    <h3>Texte analysé</h3>
    <table style="border-collapse:collapse;width:100%;font-size:12px">
      <tr><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0">Mots</td><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${meta.wordCount}</td></tr>
      <tr><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0">Phrases</td><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${meta.sentenceCount}</td></tr>
      <tr><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0">Caractères</td><td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${meta.charCount}</td></tr>
      <tr><td style="padding:4px 10px">Langue détectée</td><td style="padding:4px 10px;text-align:right;font-weight:600">${meta.language.toUpperCase()}</td></tr>
    </table>

    <h3>Méthodologie</h3>
    <p>Le score composite est calculé à partir de <strong>17 modules d'analyse linguistique</strong>, chacun mesurant un signal distinct de génération IA.
    Les modules couvrent : la burstiness (variance des longueurs de phrases), la richesse lexicale, la répétition sémantique, la densité de transitions, la voix générique, la perfection stylistique, la perplexité, la profondeur, la structure, la personnalisation, la détection de paraphrase, le style, l'équilibre des paragraphes, l'entropie, le ratio de compression, la loi de Zipf et la voix passive.</p>
    <p>Chaque module produit un score de 0 à 100, pondéré dans le score composite. Un <strong>Pattern Engine</strong> détecte additionally les motifs récurrents de l'IA via des expressions régulières.
    Le score SUCKS évalue 5 dimensions (Spécifique, Unique, Clair, Simple, Sticky) pour mesurer la qualité rédactionnelle.</p>
    <p>En complément, <strong>8 indicateurs forensiques</strong> analysent des signaux subtils (uniformité de ponctuation, diversité des débuts de phrase, traces d'outils d'humanisation, etc.).
    Enfin, <strong>12 sous-scores de détection d'humanisation</strong> (modules AWPA #39-#50) détectent les textes IA qui ont été « humanisés » par un outil tiers.</p>`;

  return { title: "1. Méthodologie et métadonnées", content };
}

function sectionGlobalScores(r: AIAnalysisResult): ScientificReportSection {
  const verdict = r.score >= 70 ? "Texte probablement généré par IA" : r.score >= 45 ? "Texte partiellement compatible avec une génération IA" : "Texte compatible avec une écriture humaine";

  const content = `
    <div style="display:flex;align-items:center;gap:24px;margin-bottom:16px">
      <div style="width:90px;height:90px;border-radius:50%;background:${r.score >= 70 ? "#dc2626" : r.score >= 45 ? "#f59e0b" : "#16a34a"};display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:#fff;flex-shrink:0">${r.score}%</div>
      <div>
        <div style="font-size:16px;font-weight:600;margin-bottom:4px">${verdict}</div>
        <div style="font-size:12px;color:#71717a">Score composite pondéré sur 17 modules + pattern engine</div>
        <div style="font-size:12px;color:#71717a">Classification : <strong>${escapeHtml(r.classificationLabel)}</strong></div>
      </div>
    </div>

    <h3>Scores détaillés par module</h3>
    ${scoreBar("Détection IA (composite)", r.score)}
    ${scoreBar("Burstiness (rythme)", r.burstinessScore)}
    ${scoreBar("Transitions (connecteurs)", r.transitionScore)}
    ${scoreBar("Voix générique", r.voiceScore)}
    ${scoreBar("Vocabulaire (TTR)", r.vocabularyScore)}
    ${scoreBar("Profondeur (concret)", r.depthScore)}
    ${scoreBar("Structure IA", r.structureScore)}
    ${scoreBar("Répétition sémantique", r.semanticRepetitionScore)}
    ${scoreBar("Personnalisation", r.personalizationScore)}
    ${scoreBar("Paraphrase IA", r.paraphraseScore)}
    ${scoreBar("Style LLM", r.styleScore)}
    ${scoreBar("Perplexité", r.perplexityScore)}
    ${scoreBar("Entropie lexicale", r.entropyScore)}
    ${scoreBar("Ratio de compression", r.compressionRatioScore)}
    ${scoreBar("Loi de Zipf", r.zipfScore)}
    ${scoreBar("Voix passive", r.passiveVoiceScore)}
    ${scoreBar("Équilibre §", r.paragraphBalanceScore)}
    ${scoreBar("Perfection (lisse)", r.perfectionScore)}
    ${scoreBar("Humanisation", r.humanizationScore)}
    ${scoreBar("SUCKS (qualité)", r.sucksScore)}
    ${scoreBar("Score Forensique", r.forensicsScore)}`;

  return { title: "2. Scores globaux et détaillés", content };
}

function sectionForensics(r: AIAnalysisResult): ScientificReportSection {
  if (!r.forensics || r.forensics.indicators.length === 0) {
    return { title: "3. Analyse forensique", content: "<p>Analyse forensique non disponible.</p>" };
  }

  const f = r.forensics;
  const content = `
    <p>Le score forensique global est de <strong>${f.score}%</strong> (seuil : ${f.threshold}%).
    ${f.triggeredCount > 0 ? `${f.triggeredCount} indicateur(s) déclenché(s) sur ${f.indicators.length}.` : "Aucun indicateur déclenché — aucun signal forensique suspect détecté."}</p>

    <h3>Indicateurs forensiques</h3>
    ${f.indicators.map(indicatorCard).join("")}

    <h3>Indicateurs déclenchés uniquement</h3>
    ${f.triggered.length > 0
      ? f.triggered.map(indicatorCard).join("")
      : "<p style='color:#16a34a;font-weight:600'>Aucun indicateur au-dessus du seuil.</p>"}`;

  return { title: "3. Analyse forensique", content };
}

function sectionHumanizationDetection(r: AIAnalysisResult): ScientificReportSection {
  if (!r.humanizationDetection) {
    return { title: "4. Détection d'humanisation", content: "<p>Analyse d'humanisation non disponible.</p>" };
  }

  const hd = r.humanizationDetection;
  const content = `
    <p>Probabilité d'humanisation : <strong>${hd.humanizationProbability}%</strong> — Classification : <strong>${escapeHtml(hd.classificationLabel)}</strong></p>

    <h3>Sous-scores avancés (modules AWPA #39-#50)</h3>
    ${scoreBar("#39 Variation syntaxique", hd.syntacticVariationScore)}
    ${scoreBar("#40 Diversité lexicale anormale", hd.lexicalDiversityScore)}
    ${scoreBar("#41 Rythme des phrases", hd.sentenceRhythmScore)}
    ${scoreBar("#42 Variance des paragraphes", hd.paragraphVarianceScore)}
    ${scoreBar("#43 Densité phrases IA", hd.aiPhraseDensity)}
    ${scoreBar("#44 Surutilisation connecteurs", hd.connectorOveruseScore)}
    ${scoreBar("#45 Préservation sémantique", hd.semanticPreservationScore)}
    ${scoreBar("#46 Variation de ton artificielle", hd.toneVariationScore)}
    ${scoreBar("#47 Marqueurs personnels forcés", hd.personalMarkerScore)}
    ${scoreBar("#48 Nuances humaines", hd.humanNuanceScore)}
    ${scoreBar("#49 Randomisation de structure", hd.structureRandomnessScore)}
    ${scoreBar("#50 Probabilité d'humanisation", hd.humanizationLikelihood)}

    <p style="font-size:11px;color:#71717a;margin-top:8px">
    Note : pour #45 (Préservation sémantique) et #48 (Nuances humaines), un score <strong>élevé est un bon signe</strong> (indique un texte naturel).
    Pour les autres sous-scores, un score élevé est suspect.</p>`;

  return { title: "4. Détection d'humanisation", content };
}

function sectionStyleFingerprint(r: AIAnalysisResult): ScientificReportSection {
  const fp = r.styleFingerprint;
  const content = `
    <p>L'empreinte de style est un profil statistique du style d'écriture du texte. Elle permet de comparer des textes entre eux ou de détecter des incohérences de style.</p>

    <table style="border-collapse:collapse;width:100%;font-size:12px">
      <tr><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">Longueur moyenne des phrases</td><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${fp.sentenceLength} mots</td></tr>
      <tr><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">Densité lexicale (TTR)</td><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${(fp.vocabularyDensity * 100).toFixed(1)}%</td></tr>
      <tr><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">Taux de connecteurs</td><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${fp.connectorRate.toFixed(4)}</td></tr>
      <tr><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">Taux de répétition</td><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${(fp.repetitionRate * 100).toFixed(1)}%</td></tr>
      <tr><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0">Complexité (longueur moy. mots)</td><td style="padding:5px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">${fp.complexity} car.</td></tr>
      <tr><td style="padding:5px 10px">Marques personnelles</td><td style="padding:5px 10px;text-align:right;font-weight:600">${fp.personalMarkers.toFixed(3)} / phrase</td></tr>
    </table>

    <p style="font-size:11px;color:#71717a;margin-top:8px">Un humain typique a un TTR entre 50-70%, une longueur moyenne de 15-25 mots, et un taux de connecteurs inférieur à 0.03.</p>`;

  return { title: "5. Empreinte de style", content };
}

function sectionIssuesAndFixes(r: AIAnalysisResult): ScientificReportSection {
  const { fixes, estimatedScoreAfter, totalIssues } = generateFixes(r);

  const issuesContent = r.details.length > 0
    ? `<table style="border-collapse:collapse;width:100%;font-size:11.5px">
        <tr style="background:#f4f4f5;font-weight:600"><td style="padding:4px 8px;border-bottom:1px solid #e4e4e7">Catégorie</td><td style="padding:4px 8px;border-bottom:1px solid #e4e4e7">Sévérité</td><td style="padding:4px 8px;border-bottom:1px solid #e4e4e7">Problème</td></tr>
        ${r.details.map(d => {
          const sevColor = d.severity === "high" ? "#dc2626" : d.severity === "medium" ? "#f59e0b" : "#16a34a";
          const sevLabel = d.severity === "high" ? "Critique" : d.severity === "medium" ? "Modéré" : "Mineur";
          return `<tr><td style="padding:4px 8px;border-bottom:1px solid #f0f0f0">${escapeHtml(d.category)}</td><td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;color:${sevColor};font-weight:600">${sevLabel}</td><td style="padding:4px 8px;border-bottom:1px solid #f0f0f0">${escapeHtml(d.issue)}</td></tr>`;
        }).join("")}
      </table>`
    : "<p style='color:#16a34a'>Aucun problème détecté.</p>";

  const fixesContent = fixes.length > 0
    ? `<p>Score estimé après application de toutes les corrections : <strong>${estimatedScoreAfter}%</strong> (${r.score - estimatedScoreAfter > 0 ? `-${r.score - estimatedScoreAfter} pts` : "aucune amélioration estimée"}).</p>
      <ol style="padding-left:20px">${fixes.map(f =>
        `<li style="margin-bottom:8px"><strong>${escapeHtml(f.problem)}</strong> ${f.estimatedImpact ? `<span style="font-size:10px;color:#71717a">[impact ${f.estimatedImpact === "high" ? "fort" : f.estimatedImpact === "medium" ? "moyen" : "faible"}]</span>` : ""}
        <div style="font-size:11px;color:#52525b;margin-top:2px">${escapeHtml(f.explanation)}</div></li>`
      ).join("")}</ol>`
    : "";

  return {
    title: "6. Problèmes détectés et corrections suggérées",
    content: `<h3>Problèmes détectés (${totalIssues})</h3>${issuesContent}${fixesContent ? "<h3>Corrections suggérées</h3>" + fixesContent : ""}`,
  };
}

// ── Phase 12: New Sections ────────────────────────────────────────────

function sectionExecutiveSummary(r: AIAnalysisResult, meta: ScientificReportMeta): ScientificReportSection {
  const verdict = r.score >= 70 ? "probablement généré par IA" : r.score >= 45 ? "partiellement compatible avec une génération IA" : "compatible avec une écriture humaine";
  const topIssues = r.details.filter(d => d.severity === 'high').slice(0, 3).map(d => d.category).join(', ') || 'aucun problème critique';
  const content = `<p>Analyse de <strong>${meta.wordCount} mots</strong> (${meta.sentenceCount} phrases, langue ${meta.language}). Le texte est <strong>${verdict}</strong> avec un score composite de <strong>${r.score}%</strong>.</p>
    <p>Principaux signaux : ${escapeHtml(topIssues)}. ${r.patternCount > 0 ? `${r.patternCount} pattern(s) IA détecté(s).` : 'Aucun pattern IA.'}</p>`;
  return { title: "Résumé exécutif", content };
}

function sectionRecommendations(r: AIAnalysisResult): ScientificReportSection {
  const triggered = r.details.filter(d => d.issue && d.recommendation);
  if (triggered.length === 0) return { title: "Recommandations", content: "<p>Aucune recommandation.</p>" };
  const content = triggered.map((d, i) =>
    `<div style="border-left:3px solid ${d.severity === 'high' ? '#dc2626' : '#f59e0b'};padding:8px 12px;margin-bottom:8px">
      <div style="font-weight:600;font-size:12px">${i + 1}. ${escapeHtml(d.category)}</div>
      <div style="font-size:11px;color:#52525b">${escapeHtml(d.recommendation!)}</div>
      ${d.expectedGain ? `<div style="font-size:10px;color:#16a34a">Gain : ${escapeHtml(d.expectedGain)}</div>` : ''}
    </div>`
  ).join('');
  return { title: "Recommandations", content };
}

function sectionAppendix(r: AIAnalysisResult, meta: ScientificReportMeta): ScientificReportSection {
  const modules: [string, number][] = [
    ['Burstiness', r.burstinessScore], ['Transitions', r.transitionScore], ['Perfection', r.perfectionScore],
    ['Voix', r.voiceScore], ['Vocabulaire', r.vocabularyScore], ['Profondeur', r.depthScore],
    ['Structure', r.structureScore], ['Rép. sémantique', r.semanticRepetitionScore],
    ['Personnalisation', r.personalizationScore], ['Paraphrase', r.paraphraseScore],
    ['Style', r.styleScore], ['Entropie', r.entropyScore], ['Compression', r.compressionRatioScore],
    ['Zipf', r.zipfScore], ['Voix passive', r.passiveVoiceScore], ['Forensique', r.forensicsScore],
  ];
  const content = `<table style="border-collapse:collapse;width:100%;font-size:11px">
    <tr style="background:#f4f4f5"><td style="padding:3px 8px">Module</td><td style="padding:3px 8px">Score</td></tr>
    ${modules.map(([l, s]) => `<tr><td style="padding:3px 8px;border-bottom:1px solid #f0f0f0">${l}</td><td style="padding:3px 8px;border-bottom:1px solid #f0f0f0;text-align:right">${s}</td></tr>`).join('')}
    </table><p style="font-size:10px;color:#71717a">Généré le ${meta.generatedAt} par UnRobot v${meta.version}</p>`;
  return { title: "Annexe", content };
}

// ── Markdown Export ───────────────────────────────────────────────────

function htmlToBasicMd(html: string): string {
  return html.replace(/<h3>(.*?)<\/h3>/g, '### $1').replace(/<strong>(.*?)<\/strong>/g, '**$1**')
    .replace(/<p>(.*?)<\/p>/gs, '$1\n\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\n{3,}/g, '\n\n');
}

export function exportReportMarkdown(analysis: AIAnalysisResult, text: string, humanize?: HumanizeStats | null): string {
  const report = generateScientificReport(analysis, text, humanize);
  let md = `# ${report.meta.title}\n\n> ${report.meta.generatedAt} | ${report.meta.wordCount} mots | ${report.meta.language}\n\n`;
  for (const s of report.sections) { md += `## ${s.title}\n\n${htmlToBasicMd(s.content)}\n\n`; }
  return md;
}

// ── API publique ────────────────────────────────────────────────────────

export interface ScientificReportData {
  meta: ScientificReportMeta;
  sections: ScientificReportSection[];
}

/** Version du moteur d'analyse. */
const ENGINE_VERSION = "3.0";

/**
 * Génère le rapport scientifique complet.
 * Retourne les sections structurées (prêtes pour HTML, PDF, ou JSON).
 */
export function generateScientificReport(
  analysis: AIAnalysisResult,
  text: string,
  humanize?: HumanizeStats | null,
): ScientificReportData {
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim());

  // Détection sommaire de la langue
  const frMarkers = (text.match(/\b(le|la|les|de|des|du|un|une|et|est|en|que|qui|dans|pour|pas|sur|ce|il|ne|se|plus|par|je)\b/gi) || []).length;
  const enMarkers = (text.match(/\b(the|is|and|of|to|in|it|that|was|for|on|are|with|as|this|be|at|have|from|or)\b/gi) || []).length;
  const total = frMarkers + enMarkers;
  const language = total === 0 ? "fr" : frMarkers / total > 0.6 ? "fr" : enMarkers / total > 0.6 ? "en" : "mixte";

  const meta: ScientificReportMeta = {
    title: "Rapport scientifique d'analyse IA",
    generatedAt: new Date().toLocaleString("fr-FR"),
    version: ENGINE_VERSION,
    wordCount: words.length,
    sentenceCount: sentences.length,
    charCount: text.length,
    language: language as "fr" | "en" | "mixte",
  };

  const sections: ScientificReportSection[] = [
    sectionExecutiveSummary(analysis, meta),
    sectionMethodology(analysis, meta),
    sectionGlobalScores(analysis),
    sectionForensics(analysis),
    sectionHumanizationDetection(analysis),
    sectionStyleFingerprint(analysis),
    sectionIssuesAndFixes(analysis),
    sectionRecommendations(analysis),
    sectionAppendix(analysis, meta),
  ];

  return { meta, sections };
}