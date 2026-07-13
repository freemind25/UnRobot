/**
 * reportPdf.ts — Génération PDF native (jsPDF) pour les rapports d'analyse UnRobot.
 * Remplace le window.print() par un vrai fichier .pdf téléchargeable.
 * Branding UnRobot + identifiants du propriétaire sur chaque page.
 */

import { jsPDF } from "jspdf";
import type { AIAnalysisResult } from "./textAnalysis";
import type { HumanizeStats } from "./humanizer";
import { downloadBlob } from "./utils";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────

export interface ReportData {
  generatedAt: string;
  text: string;
  analysis: AIAnalysisResult | null;
  humanize: HumanizeStats | null;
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
  doc.text(`UnRobot — Detection d'IA 100% locale`, margin, footerY);
  if (owner.name && owner.name !== "Utilisateur UnRobot") {
    doc.text(owner.name, pageW / 2, footerY, { align: "center" });
  }
  doc.text(`Page ${doc.getNumberOfPages()}/${pageCount}`, pageW - margin, footerY, { align: "right" });
}

// ── Main: generate and download PDF ──────────────────────────────────────────

export function downloadReportPDFNative(data: ReportData) {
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
  doc.text("Genere le " + formatDate(data.generatedAt) + " — Traitement 100% local", margin, y);
  y += 4;
  doc.text("Proprietaire : " + owner.name + (owner.email ? " | " + owner.email : ""), margin, y);
  y += 4;
  doc.text("Reference : " + ref, margin, y);
  y += 8;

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

    y += 42;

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