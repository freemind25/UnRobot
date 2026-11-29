/**
 * reportPdf.ts — Génération PDF native (jsPDF) pour les rapports d'analyse UnRobot.
 * Remplace le window.print() par un vrai fichier .pdf téléchargeable.
 * Branding UnRobot + identifiants du propriétaire sur chaque page.
 */

import type { jsPDF } from "jspdf";
import type { AIAnalysisResult } from "./textAnalysis";
import type { HumanizeStats } from "./humanizer";
import { downloadBlob } from "./utils";
import { toast } from "sonner";
import { getModelState, getModelInfo } from "./ml/modelService";

// ── Types ────────────────────────────────────────────────────────────────────

export interface ReportData {
  generatedAt: string;
  text: string;
  analysis: AIAnalysisResult | null;
  humanize: HumanizeStats | null;
  /** Waterfall des contributions au score (optionnel — wigolo-style transparency) */
  moduleContributions?: ModuleContribution[];
}

export interface ModuleContribution {
  id: string;
  label: string;
  score: number;
  weight: number;
  contribution: number;
}

export interface OwnerInfo {
  name: string;       // Nom du propriétaire / organisation
  email?: string;
  reference?: string; // Référence interne (ex: "RAP-2026-001")
}

const STORAGE_KEY_OWNER = "unrobot-owner-info";
const STORAGE_KEY_VERSION = "unrobot-app-version";

// ── Helpers ──────────────────────────────────────────────────────────────────

function getOwnerInfo(): OwnerInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OWNER);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { name: "Utilisateur UnRobot", email: "", reference: "" };
}

function scoreColorHex(pct: number): string {
  if (pct >= 70) return "#B44A4A"; // red
  if (pct >= 45) return "#C17F4A"; // amber
  return "#4A7C59"; // green
}

function scoreLabel(pct: number): string {
  if (pct >= 70) return "Forte suspicion IA";
  if (pct >= 45) return "Suspicion moderee";
  return "Ecriture humaine probable";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

function generateRef(): string {
  const d = new Date();
  const num = String(Math.floor(Math.random() * 9000) + 1000);
  return `UR-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${num}`;
}

/** Clamp text to maxWidth and return array of lines. */
function wrapText(doc: jsPDF, text: string, maxWidth: number, fontSize: number): string[] {
  doc.setFontSize(fontSize);
  const lines: string[] = [];
  // split by explicit newlines first
  const paragraphs = text.split(/\n/);
  for (const para of paragraphs) {
    if (!para.trim()) { lines.push(""); continue; }
    const words = para.split(/\s+/);
    let currentLine = "";
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (doc.getTextWidth(test) > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  return lines;
}

// ── Page template (header + footer on every page) ────────────────────────────

function addPageTemplate(doc: jsPDF, owner: OwnerInfo, ref: string, pageCount: number) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;

  // Top accent line
  doc.setDrawColor(146, 118, 31); // ACCENT
  doc.setLineWidth(0.8);
  doc.line(margin, 10, pageW - margin, 10);

  // Header left: UnRobot
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(78, 71, 50); // HEADER_FILL
  doc.text("UnRobot", margin, 17);

  // Header center: reference
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(138, 133, 120); // TEXT_MUTED
  doc.text(ref, pageW / 2, 17, { align: "center" });

  // Header right: date
  const dateStr = new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  doc.text(dateStr, pageW - margin, 17, { align: "right" });

  // Separator line under header
  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.3);
  doc.line(margin, 20, pageW - margin, 20);

  // Footer
  const footerY = pageH - 8;
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, footerY - 3, pageW - margin, footerY - 3);

  doc.setFontSize(7);
  doc.setTextColor(138, 133, 120);
  doc.text(`UnRobot — Détection d'IA, traitement local`, margin, footerY);
  if (owner.name && owner.name !== "Utilisateur UnRobot") {
    doc.text(owner.name, pageW / 2, footerY, { align: "center" });
  }
  doc.text(`Page ${doc.getNumberOfPages()}/${pageCount}`, pageW - margin, footerY, { align: "right" });
}

// ── Main: generate and download PDF ──────────────────────────────────────────

export async function downloadReportPDFNative(data: ReportData): Promise<void> {
  // Import dynamique : jsPDF (~150 Ko minifié) hors du bundle initial —
  // il n'est nécessaire qu'au moment de télécharger un rapport (P5).
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const owner = getOwnerInfo();
  const ref = owner.reference || generateRef();
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentW = pageW - 2 * margin;
  let y = 25; // start below header

  const a = data.analysis;
  const h = data.humanize;

  // ── We need 2 passes: first to know page count, then to add templates ──
  // Strategy: build all content, then add headers/footers retroactively

  // ═══ PAGE 1: Title + Score Hero ═══
  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(45, 42, 38);
  doc.text("Rapport d'Analyse IA", margin, y + 6);
  y += 12;

  // Subtitle
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(138, 133, 120);
  doc.text("Genere le " + formatDate(data.generatedAt) + " — Traitement local — vos textes ne quittent pas votre machine", margin, y);
  y += 4;
  doc.text("Proprietaire : " + owner.name + (owner.email ? " | " + owner.email : ""), margin, y);
  y += 4;
  doc.text("Reference : " + ref, margin, y);
  y += 8;

  // ── Model integrity banner (inspired by wigolo's "degraded state is always surfaced") ──
  const modelState = getModelState();
  const modelInfo = getModelInfo();
  if (modelState === "ready" && modelInfo?.source === "builtin") {
    doc.setFillColor(193, 127, 74); // amber
    doc.roundedRect(margin, y, contentW, 14, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("AVERTISSEMENT — Mode de secours actif", margin + 4, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("Le modele ONNX n'a pas pu etre charge. Les resultats utilisent le modele de secours integre (~2 Ko).", margin + 4, y + 10);
    doc.text("La precision est reduite par rapport au modele XGBoost v3 (F1=0.97). Verifiez que /models/ est accessible.", margin + 4, y + 13.5);
    y += 18;
  } else if (modelInfo) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(138, 133, 120);
    doc.text("Modele : " + modelInfo.name + " (v" + modelInfo.version + ")", margin, y);
    y += 5;
  }

  if (a) {
    // ── Score Hero Box ──
    const mainScore = a.score;
    const colorHex = scoreColorHex(mainScore);
    const r = parseInt(colorHex.slice(1, 3), 16);
    const g = parseInt(colorHex.slice(3, 5), 16);
    const b = parseInt(colorHex.slice(5, 7), 16);

    // Score circle
    const circleX = margin + 18;
    const circleY = y + 18;
    const circleR = 16;

    doc.setFillColor(r, g, b);
    doc.circle(circleX, circleY, circleR, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text(`${mainScore}%`, circleX, circleY + 1, { align: "center", baseline: "middle" });

    // Verdict
    doc.setFontSize(11);
    doc.setTextColor(45, 42, 38);
    doc.text(scoreLabel(mainScore), margin + 40, y + 10);

    // Stats
    const wc = data.text.split(/\s+/).filter(Boolean).length;
    const sc = data.text.split(/[.!?]+/).filter(s => s.trim()).length;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(138, 133, 120);
    doc.text(`${wc} mots | ${sc} phrases | ${data.text.length} car. | ${a.patternCount} motif(s) IA`, margin + 40, y + 17);

    // Bypass alert (paraphrase shield — inspired by wigolo's degraded state transparency)
    if (a.gptZero?.paraphraseShield?.bypassDetected) {
      const shield = a.gptZero.paraphraseShield;
      y += 2;
      doc.setFillColor(180, 74, 74);
      doc.roundedRect(margin, y, contentW, 8, 2, 2, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text("ALERTTE CONTOURNEMENT — Score de contournement : " + shield.score + "%", margin + 4, y + 5.2);
      const activeSignals = shield.signals.filter(s => s.detected).map(s => s.name).join(", ");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.text("Signaux actifs : " + activeSignals, margin + contentW * 0.55, y + 5.2);
      y += 12;
    }

    y += 42;

    // ── Waterfall Chart: Module Contributions (visual horizontal bar chart) ──
    if (data.moduleContributions && data.moduleContributions.length > 0) {
      if (y > 200) { doc.addPage(); y = 25; }

      // Section title with total badge
      const sorted = [...data.moduleContributions].sort(
        (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
      );
      const totalContrib = sorted.reduce((s, c) => s + c.contribution, 0);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(78, 71, 50);
      doc.text("Decomposition du Score", margin, y);

      // Total badge on the right
      const totalStr = (totalContrib > 0 ? "+" : "") + totalContrib.toFixed(1);
      const totalColor = totalContrib > 0 ? [74, 124, 89] : totalContrib < 0 ? [180, 74, 74] : [193, 127, 74];
      doc.setFontSize(10);
      const badgeW = doc.getTextWidth(totalStr) + 8;
      doc.setFillColor(totalColor[0], totalColor[1], totalColor[2]);
      doc.roundedRect(pageW - margin - badgeW, y - 5, badgeW, 7, 1.5, 1.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text(totalStr, pageW - margin - badgeW / 2, y - 1, { align: "center" });

      y += 10;

      // ── Chart layout constants ──
      const labelW = 42;           // Left label column width
      const chartLeft = margin + labelW + 2;
      const chartW = contentW - labelW - 2;
      const rowH = 6.5;            // Height per bar row
      const barH = 4;              // Bar thickness

      // Compute axis domain (symmetric around zero with padding)
      const maxAbsContrib = Math.max(...sorted.map(c => Math.abs(c.contribution)), 1);
      const axisMax = Math.ceil(maxAbsContrib * 1.25 * 10) / 10;
      const axisMin = -axisMax;

      // Zero line X position
      const zeroX = chartLeft + (0 - axisMin) / (axisMax - axisMin) * chartW;

      // ── Draw gridlines and axis labels ──
      const gridSteps = 5;
      const gridStep = (axisMax - axisMin) / gridSteps;
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      for (let i = 0; i <= gridSteps; i++) {
        const val = axisMin + i * gridStep;
        const gx = chartLeft + (val - axisMin) / (axisMax - axisMin) * chartW;
        doc.setDrawColor(228, 228, 231);
        doc.setLineWidth(0.15);
        doc.line(gx, y, gx, y + sorted.length * rowH + rowH + 4);
        doc.setTextColor(168, 163, 150);
        doc.text(val.toFixed(1), gx, y - 1, { align: "center" });
      }

      // Zero line (thicker)
      doc.setDrawColor(148, 143, 130);
      doc.setLineWidth(0.4);
      doc.line(zeroX, y, zeroX, y + sorted.length * rowH + rowH + 4);

      y += 2;

      // ── Draw bars ──
      for (let i = 0; i < sorted.length; i++) {
        if (y + rowH > 275) { doc.addPage(); y = 25; }
        const c = sorted[i];
        const barY = y + (rowH - barH) / 2;
        const barStartX = c.contribution >= 0 ? zeroX : zeroX + (c.contribution / (axisMax - axisMin)) * chartW;
        const barEndX = c.contribution >= 0 ? zeroX + (c.contribution / (axisMax - axisMin)) * chartW : zeroX;
        const actualBarW = Math.abs(barEndX - barStartX);

        // Alternating row background
        if (i % 2 === 0) {
          doc.setFillColor(250, 250, 249);
          doc.rect(chartLeft, y, chartW, rowH, "F");
        }

        // Color based on raw score (same logic as WaterfallChart.tsx)
        const barColor = c.score >= 70 ? [180, 74, 74] : c.score >= 30 ? [193, 127, 74] : [74, 124, 89];

        // Draw the bar
        if (actualBarW > 0.3) {
          doc.setFillColor(barColor[0], barColor[1], barColor[2]);
          // Use rounded rect for bars wider than 2mm
          if (actualBarW > 2) {
            doc.roundedRect(barStartX, barY, actualBarW, barH, 1, 1, "F");
          } else {
            doc.rect(barStartX, barY, actualBarW, barH, "F");
          }
        }

        // Value label at bar end
        const valStr = (c.contribution > 0 ? "+" : "") + c.contribution.toFixed(1);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(45, 42, 38);
        const valLabelX = c.contribution >= 0 ? barEndX + 1.5 : barStartX - 1.5;
        doc.text(valStr, valLabelX, y + rowH / 2 + 0.5, { align: c.contribution >= 0 ? "left" : "right" });

        // Module label (left side)
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(82, 82, 91);
        // Truncate label if too long
        let label = c.label;
        while (doc.getTextWidth(label) > labelW - 2 && label.length > 3) {
          label = label.slice(0, -1);
        }
        if (label !== c.label) label += "..";
        doc.text(label, margin, y + rowH / 2 + 0.5, { align: "left" });

        y += rowH;
      }

      // ── Total bar (gray, semi-transparent effect) ──
      y += 1;
      if (y + rowH > 275) { doc.addPage(); y = 25; }
      const totalBarY = y + (rowH - barH) / 2;
      const totalStartX = totalContrib >= 0 ? zeroX : zeroX + (totalContrib / (axisMax - axisMin)) * chartW;
      const totalEndX = totalContrib >= 0 ? zeroX + (totalContrib / (axisMax - axisMin)) * chartW : zeroX;
      const totalBarW = Math.abs(totalEndX - totalStartX);

      // Separator line above total
      doc.setDrawColor(200, 200, 198);
      doc.setLineWidth(0.3);
      doc.line(margin, y - 1, pageW - margin, y - 1);

      if (totalBarW > 0.3) {
        doc.setFillColor(138, 133, 120);
        doc.roundedRect(totalStartX, totalBarY, totalBarW, barH, 1, 1, "F");
      }

      // Total label
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(78, 71, 50);
      doc.text("Total composite", margin, y + rowH / 2 + 0.5);

      const totalValStr = (totalContrib > 0 ? "+" : "") + totalContrib.toFixed(1);
      const totalValX = totalContrib >= 0 ? totalEndX + 1.5 : totalStartX - 1.5;
      doc.text(totalValStr, totalValX, y + rowH / 2 + 0.5, { align: totalContrib >= 0 ? "left" : "right" });

      y += rowH + 8;

      // ── Legend ──
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      const legendY = y;
      const legendItems = [
        { color: [74, 124, 89], label: "Score < 30% (faible)" },
        { color: [193, 127, 74], label: "Score 30-70% (moyen)" },
        { color: [180, 74, 74], label: "Score >= 70% (eleve)" },
      ];
      let legendX = margin;
      for (const item of legendItems) {
        doc.setFillColor(item.color[0], item.color[1], item.color[2]);
        doc.roundedRect(legendX, legendY - 1.5, 3, 3, 0.5, 0.5, "F");
        doc.setTextColor(138, 133, 120);
        doc.text(item.label, legendX + 4.5, legendY + 0.5);
        legendX += doc.getTextWidth(item.label) + 10;
      }
      y += 8;
    }

    // ── Detailed Scores Table ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(78, 71, 50);
    doc.text("Detail des Scores LIC", margin, y);
    y += 6;

    const metrics: [string, number][] = [
      ["Detection IA", a.score],
      ["Humanisation", a.humanizationScore],
      ["Burstiness", a.burstinessScore],
      ["Transitions", a.transitionScore],
      ["Voix generique", a.voiceScore],
      ["Vocabulaire", a.vocabularyScore],
      ["Perplexite", a.perplexityScore],
      ["Profondeur", a.depthScore],
      ["Structure IA", a.structureScore],
      ["Repetition semantique", a.semanticRepetitionScore],
      ["Personnalisation", a.personalizationScore],
      ["Paraphrase IA", a.paraphraseScore],
      ["Style", a.styleScore],
      ["Equilibre paragraphes", a.paragraphBalanceScore],
      ["Entropie", a.entropyScore],
      ["Compression", a.compressionRatioScore],
      ["Zipf", a.zipfScore],
      ["Voix passive", a.passiveVoiceScore],
    ];

    // Table header
    doc.setFillColor(78, 71, 50);
    doc.rect(margin, y, contentW, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("Module", margin + 3, y + 5);
    doc.text("Score", margin + contentW * 0.6, y + 5);
    doc.text("Barre", margin + contentW * 0.75, y + 5);
    y += 8;

    doc.setFont("helvetica", "normal");
    for (const [label, score] of metrics) {
      if (y > 270) {
        doc.addPage();
        y = 25;
      }
      const sc2 = scoreColorHex(score);
      const sr = parseInt(sc2.slice(1, 3), 16);
      const sg = parseInt(sc2.slice(3, 5), 16);
      const sb = parseInt(sc2.slice(5, 7), 16);

      // Alternating row bg
      if (metrics.indexOf([label, score]) % 2 === 0) {
        doc.setFillColor(245, 245, 244);
        doc.rect(margin, y - 3, contentW, 6, "F");
      }

      doc.setTextColor(45, 42, 38);
      doc.setFontSize(8);
      doc.text(label, margin + 3, y);

      doc.setTextColor(sr, sg, sb);
      doc.setFont("helvetica", "bold");
      doc.text(`${score}%`, margin + contentW * 0.6, y);

      // Mini bar
      const barX = margin + contentW * 0.7;
      const barW = contentW * 0.25;
      const barH = 3;
      doc.setFillColor(228, 228, 231);
      doc.rect(barX, y - barH / 2 - 0.5, barW, barH, "F");
      doc.setFillColor(sr, sg, sb);
      doc.rect(barX, y - barH / 2 - 0.5, barW * score / 100, barH, "F");

      doc.setFont("helvetica", "normal");
      y += 6;
    }

    y += 6;

    // ── Humanization (if available) ──
    if (h) {
      if (y > 250) { doc.addPage(); y = 25; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(78, 71, 50);
      doc.text("Humanisation", margin, y);
      y += 7;

      const beforeC = scoreColorHex(h.scoreBefore);
      const afterC = scoreColorHex(h.scoreAfter);

      doc.setFontSize(9);
      doc.setTextColor(45, 42, 38);
      doc.text(`Avant : ${h.scoreBefore}%`, margin + 3, y);
      doc.text(`Apres : ${h.scoreAfter}%`, margin + 60, y);
      doc.text(`Mode : ${h.mode} | Intensite : ${h.intensity}`, margin + 120, y);
      y += 5;
      doc.text(`Passes : ${h.passes} | Modifications : ${h.modificationsCount}`, margin + 3, y);
      y += 5;
      if (y > 245) { doc.addPage(); y = 25; }
      doc.text(`Gauge : ${h.humanScoreTriColor} | Fidelite : ${h.semanticFidelity}% | Entropie : ${h.zipPyEntropy}/100`, margin + 3, y);
      y += 5;
      doc.text(`Variation de mots : ${h.wordDelta > 0 ? `+${h.wordDelta}` : h.wordDelta} | 5-grammes casses : ${h.fiveGramBreakage}`, margin + 3, y);
      y += 8;
    }

    // ── Style Fingerprint ──
    if (a.styleFingerprint) {
      if (y > 250) { doc.addPage(); y = 25; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(78, 71, 50);
      doc.text("Empreinte de Style", margin, y);
      y += 7;

      const fp = a.styleFingerprint;
      const fpData: [string, string][] = [
        ["Longueur moy. phrases", `${fp.sentenceLength} mots`],
        ["Densite lexicale (TTR)", `${(fp.vocabularyDensity * 100).toFixed(1)}%`],
        ["Taux de connecteurs", fp.connectorRate.toFixed(4)],
        ["Taux de repetition", `${(fp.repetitionRate * 100).toFixed(1)}%`],
        ["Complexite", `${fp.complexity} car.`],
        ["Marques personnelles", `${fp.personalMarkers.toFixed(3)} / phrase`],
      ];

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      for (const [label, value] of fpData) {
        doc.setTextColor(138, 133, 120);
        doc.text(label, margin + 3, y);
        doc.setTextColor(45, 42, 38);
        doc.setFont("helvetica", "bold");
        doc.text(value, margin + contentW * 0.45, y);
        doc.setFont("helvetica", "normal");
        y += 5.5;
      }
      y += 6;
    }

    // ── Classification ──
    if (a.classificationLabel) {
      if (y > 270) { doc.addPage(); y = 25; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(78, 71, 50);
      doc.text("Classification", margin, y);
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(45, 42, 38);
      doc.text(a.classificationLabel, margin + 3, y);
      y += 10;
    }

    // ── Top Issues ──
    if (a.details.length > 0) {
      if (y > 240) { doc.addPage(); y = 25; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(78, 71, 50);
      doc.text(`Problemes detectes (${a.details.length})`, margin, y);
      y += 7;

      const topIssues = a.details.slice(0, 15);
      doc.setFont("helvetica", "normal");
      for (const d of topIssues) {
        if (y > 275) { doc.addPage(); y = 25; }

        const sevColor = d.severity === "high" ? "#B44A4A" : d.severity === "medium" ? "#C17F4A" : "#4A7C59";
        const sevR = parseInt(sevColor.slice(1, 3), 16);
        const sevG = parseInt(sevColor.slice(3, 5), 16);
        const sevB = parseInt(sevColor.slice(5, 7), 16);

        // Severity dot
        doc.setFillColor(sevR, sevG, sevB);
        doc.circle(margin + 2, y - 1, 1.5, "F");

        // Category + issue
        doc.setFontSize(8);
        doc.setTextColor(138, 133, 120);
        doc.text(d.category, margin + 6, y);
        doc.setTextColor(45, 42, 38);
        const issueLines = wrapText(doc, d.issue, contentW - 10, 8);
        doc.text(issueLines[0] || "", margin + 6, y + 4);
        y += Math.max(8, 4 + issueLines.length * 3.5 + 2);
      }
      y += 6;
    }
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(138, 133, 120);
    doc.text("Aucune analyse disponible. Lancez une analyse pour generer un rapport complet.", margin, y + 10);
    y += 20;
  }

  // ── Text excerpt (last page or new page) ──
  if (y > 230) { doc.addPage(); y = 25; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(78, 71, 50);
  doc.text("Texte analyse", margin, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);

  const maxTextH = 60;
  const excerpt = data.text.length > 1500 ? data.text.slice(0, 1500) + "..." : data.text;
  const textLines = wrapText(doc, excerpt, contentW, 8);
  let textH = 0;
  for (const line of textLines) {
    if (y + textH > 275) break;
    doc.text(line, margin + 2, y + textH + 3);
    textH += 3.5;
  }

  // ── Now add header/footer to ALL pages ──
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    addPageTemplate(doc, owner, ref, totalPages);
  }

  // ── Download ──
  const pdfBlob = doc.output("blob");
  downloadBlob(pdfBlob, `rapport-unrobot-${ref}.pdf`);
  toast.success("Rapport PDF telecharge");
}

// ── Save owner info ──────────────────────────────────────────────────────────

export function saveOwnerInfo(info: Partial<OwnerInfo>): void {
  const current = getOwnerInfo();
  const updated = { ...current, ...info };
  try {
    localStorage.setItem(STORAGE_KEY_OWNER, JSON.stringify(updated));
  } catch { /* ignore */ }
}