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
import type { EvidenceGraph, HumanizationHeatmap } from "./forensicsV2";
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
    L'analyse est réalisée <strong>localement</strong> — vos textes ne quittent pas votre machine (polices Google au chargement ; passerelle LLM uniquement si vous l'activez).</p>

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

// ── Phase 12: Evidence Graph + Heatmap + DNA Chart Sections ──────────

function radarSvgHtml(scores: { label: string; value: number }[]): string {
  const n = scores.length;
  if (n < 3) return "<p>Données insuffisantes pour le graphique radar.</p>";
  const cx = 120, cy = 120, r = 90;
  const angleStep = (2 * Math.PI) / n;
  const startAngle = -Math.PI / 2;

  let grid = "";
  for (const ring of [0.25, 0.5, 0.75, 1]) {
    const pts: string[] = [];
    for (let i = 0; i < n; i++) {
      const a = startAngle + i * angleStep;
      pts.push(`${cx + r * ring * Math.cos(a)},${cy + r * ring * Math.sin(a)}`);
    }
    grid += `<polygon points="${pts.join(" ")}" fill="none" stroke="#e4e4e7" stroke-width="0.8"/>`;
  }

  let axes = "";
  for (let i = 0; i < n; i++) {
    const a = startAngle + i * angleStep;
    axes += `<line x1="${cx}" y1="${cy}" x2="${cx + r * Math.cos(a)}" y2="${cy + r * Math.sin(a)}" stroke="#e4e4e7" stroke-width="0.5"/>`;
  }

  const dataPts: string[] = [];
  let dots = "";
  for (let i = 0; i < n; i++) {
    const a = startAngle + i * angleStep;
    const v = Math.max(0, Math.min(100, scores[i].value)) / 100;
    dataPts.push(`${cx + r * v * Math.cos(a)},${cy + r * v * Math.sin(a)}`);
    dots += `<circle cx="${cx + r * v * Math.cos(a)}" cy="${cy + r * v * Math.sin(a)}" r="3" fill="#6B4FBB" stroke="#fff" stroke-width="1.5"/>`;
  }

  let labels = "";
  for (let i = 0; i < n; i++) {
    const a = startAngle + i * angleStep;
    const lx = cx + (r + 18) * Math.cos(a);
    const ly = cy + (r + 18) * Math.sin(a);
    const anchor = Math.abs(Math.cos(a)) < 0.1 ? "middle" : Math.cos(a) > 0 ? "start" : "end";
    const dy = Math.abs(Math.sin(a)) < 0.1 ? 4 : Math.sin(a) > 0 ? 14 : -4;
    labels += `<text x="${lx}" y="${ly + dy}" text-anchor="${anchor}" font-size="9" fill="#52525b" font-family="system-ui">${scores[i].label}</text>`;
  }

  return `<svg viewBox="0 0 240 240" width="240" height="240" style="display:block;margin:0 auto">
    ${grid}${axes}
    <polygon points="${dataPts.join(" ")}" fill="rgba(107,79,187,0.15)" stroke="#6B4FBB" stroke-width="2"/>
    ${dots}${labels}
  </svg>`;
}

function sectionDnaChart(r: AIAnalysisResult): ScientificReportSection {
  const fp = r.styleFingerprint;
  const scores = [
    { label: "TTR", value: Math.round(fp.vocabularyDensity * 100) },
    { label: "Rythme", value: Math.min(100, Math.round((fp.sentenceLength / 30) * 100)) },
    { label: "Connecteurs", value: Math.min(100, Math.round(fp.connectorRate * 1000)) },
    { label: "Répétition", value: Math.min(100, Math.round(fp.repetitionRate * 500)) },
    { label: "Complexité", value: Math.min(100, Math.round((fp.complexity / 10) * 100)) },
    { label: "Personnel", value: Math.min(100, Math.round(fp.personalMarkers * 200)) },
  ];

  return {
    title: "5b. ADN stylistique (Radar)",
    content: `<p>Visualisation radar de l'empreinte de style. Chaque axe représente un signal stylistique distinct.</p>
    ${radarSvgHtml(scores)}
    <p style="font-size:11px;color:#71717a;text-align:center;margin-top:4px">6 dimensions du profil stylistique — plus le polygone est grand et irrégulier, plus le style est distinctif.</p>`,
  };
}

function sectionEvidenceGraph(r: AIAnalysisResult): ScientificReportSection {
  // Build a lightweight evidence graph from analysis details
  const detailsByCategory = new Map<string, typeof r.details>();
  for (const d of r.details) {
    const cat = d.category || 'other';
    if (!detailsByCategory.has(cat)) detailsByCategory.set(cat, []);
    detailsByCategory.get(cat)!.push(d);
  }

  const nodesHtml = Array.from(detailsByCategory.entries()).map(([cat, details]) => {
    const maxSeverity = details.some(d => d.severity === 'high') ? 'high' : details.some(d => d.severity === 'medium') ? 'medium' : 'low';
    const color = maxSeverity === 'high' ? '#dc2626' : maxSeverity === 'medium' ? '#f59e0b' : '#16a34a';
    const score = details.reduce((s, dd) => s + (dd.impact === 'high' ? 3 : dd.impact === 'medium' ? 2 : 1), 0) / details.length;
    return `<tr>
      <td style="padding:4px 10px;border-bottom:1px solid #f0f0f0"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:6px"></span>${escapeHtml(cat)}</td>
      <td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:center">${details.length}</td>
      <td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:center;font-weight:600;color:${color}">${maxSeverity}</td>
      <td style="padding:4px 10px;border-bottom:1px solid #f0f0f0;text-align:right">${score.toFixed(2)}</td>
    </tr>`;
  }).join('');

  // Correlations between categories (edges)
  const categories = Array.from(detailsByCategory.keys());
  const edgesHtml = categories.length > 1
    ? `<h3>Corrélations détectées</h3><p style="font-size:11px;color:#71717a">Les catégories partageant des phrases (sentenceId) sont corrélées.</p><ul style="font-size:11px;padding-left:16px">${categories.slice(0, -1).map((cat, i) => {
        const overlapping = new Set<number>();
        const catDetails = detailsByCategory.get(cat) || [];
        for (const d of catDetails) {
          if (d.sentenceId != null) overlapping.add(d.sentenceId);
        }
        for (let j = i + 1; j < categories.length; j++) {
          const otherDetails = detailsByCategory.get(categories[j]) || [];
          for (const d of otherDetails) {
            if (d.sentenceId != null && overlapping.has(d.sentenceId)) {
              return `<li><strong>${escapeHtml(cat)}</strong> ↔ <strong>${escapeHtml(categories[j])}</strong> (phrase #${d.sentenceId})</li>`;
            }
          }
        }
        return '';
      }).filter(Boolean).slice(0, 10).join('')}</ul>`
    : '';

  return {
    title: "6a. Graphe de preuves (Evidence Graph)",
    content: `<p>Le graphe de preuves relie les catégories de détection entre elles selon les phrases qu'elles partagent.</p>
    <table style="border-collapse:collapse;width:100%;font-size:12px">
      <tr style="background:#f4f4f5;font-weight:600"><td style="padding:4px 10px">Nœud (catégorie)</td><td style="padding:4px 10px;text-align:center">Détails</td><td style="padding:4px 10px;text-align:center">Sévérité max</td><td style="padding:4px 10px;text-align:right">Impact moy.</td></tr>
      ${nodesHtml || '<tr><td colspan="4" style="padding:8px;text-align:center;color:#71717a">Aucun nœud de preuve.</td></tr>'}
    </table>${edgesHtml}`,
  };
}

function sectionHeatmap(r: AIAnalysisResult): ScientificReportSection {
  // Derive sentence-level heatmap from details with sentenceId
  const sentenceMap = new Map<number, { score: number; count: number; text: string }>();
  for (const d of r.details) {
    if (d.sentenceId != null) {
      const existing = sentenceMap.get(d.sentenceId) || { score: 0, count: 0, text: d.issue || '' };
      const impactNum = d.impact === 'high' ? 3 : d.impact === 'medium' ? 2 : 1;
      existing.score += impactNum;
      existing.count += 1;
      sentenceMap.set(d.sentenceId, existing);
    }
  }

  if (sentenceMap.size === 0) {
    return { title: "6b. Carte de chaleur (Heatmap)", content: "<p>Données de heatmap non disponibles (aucun détail par phrase).</p>" };
  }

  const entries = Array.from(sentenceMap.entries()).sort((a, b) => b[1].score - a[1].score);
  const maxScore = Math.max(...entries.map(([, v]) => v.score), 1);

  const rowsHtml = entries.map(([id, v]) => {
    const pct = Math.round((v.score / maxScore) * 100);
    const color = pct >= 70 ? '#dc2626' : pct >= 40 ? '#f59e0b' : '#16a34a';
    const bg = pct >= 70 ? '#fef2f2' : pct >= 40 ? '#fffbeb' : '#f0fdf4';
    return `<tr style="background:${bg}">
      <td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;text-align:center;font-weight:600">#${id + 1}</td>
      <td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;font-size:11px;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(v.text)}</td>
      <td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;text-align:center">${v.count}</td>
      <td style="padding:4px 8px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:700;color:${color}">${v.score.toFixed(2)}</td>
    </tr>`;
  }).join('');

  return {
    title: "6b. Carte de chaleur (Heatmap)",
    content: `<p>Visualisation par phrase de la concentration des signaux IA. Les phrases les plus sombres concentrent le plus de détections.</p>
    <table style="border-collapse:collapse;width:100%;font-size:12px">
      <tr style="background:#f4f4f5;font-weight:600"><td style="padding:4px 8px;text-align:center">Phrase</td><td style="padding:4px 8px">Problème principal</td><td style="padding:4px 8px;text-align:center">Signaux</td><td style="padding:4px 8px;text-align:right">Score</td></tr>
      ${rowsHtml}
    </table>`,
  };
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
    sectionDnaChart(analysis),
    sectionEvidenceGraph(analysis),
    sectionHeatmap(analysis),
    sectionIssuesAndFixes(analysis),
    sectionRecommendations(analysis),
    sectionAppendix(analysis, meta),
  ];

  return { meta, sections };
}