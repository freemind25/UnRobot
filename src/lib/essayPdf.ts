/**
 * essayPdf.ts — Export d'un essai généré (plan + texte + bibliographie) en PDF.
 * Utilise jsPDF importé dynamiquement (hors du bundle initial).
 */
import type { jsPDF } from "jspdf";
import { downloadBlob } from "./utils";
import type { EssayResult } from "./essayLab";

export async function downloadEssayPDF(result: EssayResult, topic: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentW = pageW - 2 * margin;
  let y = 20;

  const addPageIfNeeded = (needed: number) => {
    if (y + needed > pageH - 15) {
      doc.addPage();
      y = 20;
    }
  };

  const wrap = (text: string, size: number): string[] => {
    doc.setFontSize(size);
    const lines: string[] = [];
    for (const para of text.split(/\n/)) {
      if (!para.trim()) { lines.push(""); continue; }
      const words = para.split(/\s+/);
      let cur = "";
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (doc.getTextWidth(test) > contentW && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
    }
    return lines;
  };

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(45, 42, 38);
  doc.text("Essai généré — UnRobot", margin, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(138, 133, 120);
  doc.text(`Sujet : ${topic}`, margin, y);
  y += 5;
  doc.text(`Mots : ${result.stats.words} | Paragraphes : ${result.stats.paragraphs} | Temps de lecture : ${result.stats.readTime}`, margin, y);
  y += 5;
  doc.text(`Source : ${result.sourceMode === "crossref" ? "Crossref" : "Démonstration"}`, margin, y);
  y += 10;

  // Outline
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(78, 71, 50);
  doc.text("Plan", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(45, 42, 38);
  for (const item of result.outline) {
    addPageIfNeeded(8);
    doc.setFont("helvetica", "bold");
    doc.text(item.title, margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const descLines = wrap(item.desc, 9);
    for (const l of descLines) {
      addPageIfNeeded(4);
      doc.text(l, margin + 4, y);
      y += 4;
    }
    y += 2;
  }
  y += 4;

  // Essay
  addPageIfNeeded(10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(78, 71, 50);
  doc.text("Essai", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(45, 42, 38);
  const essayLines = wrap(result.essay, 10);
  for (const l of essayLines) {
    addPageIfNeeded(4.5);
    doc.text(l, margin, y);
    y += 4.5;
  }
  y += 6;

  // Bibliography
  addPageIfNeeded(10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(78, 71, 50);
  doc.text("Bibliographie", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(45, 42, 38);
  const bibLines = wrap(result.bibliography, 9);
  for (const l of bibLines) {
    addPageIfNeeded(4);
    doc.text(l, margin, y);
    y += 4;
  }

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(138, 133, 120);
    doc.text(`UnRobot — Essai généré | Page ${p}/${totalPages}`, pageW / 2, pageH - 8, { align: "center" });
  }

  const blob = doc.output("blob");
  downloadBlob(blob, `essai-${topic.slice(0, 30).replace(/\s+/g, "-")}.pdf`);
}