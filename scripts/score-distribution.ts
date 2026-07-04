/**
 * Distribution des scores — Analyse la zone ambiguë pour le nouveau statut "Indéterminé".
 *
 * Parcourt tous les datasets, calcule les scores, et montre:
 * - Distribution par buckets de 10 points
 * - Pour chaque bucket: nb IA, nb Human, classification actuelle
 * - Zone de chevauchement IA/Human
 *
 * Usage: npx tsx scripts/score-distribution.ts
 */

import { analyzeText } from "../src/lib/textAnalysis";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

interface Sample {
  text: string;
  label: string;
}

function loadDatasets(dir: string, minLen = 150) {
  const files = readdirSync(dir).filter(f => f.endsWith(".json")).sort();
  const seen = new Set<string>();
  const samples: Sample[] = [];

  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf-8"));
    const items: Sample[] = Array.isArray(raw) ? raw : [raw];
    for (const s of items) {
      if (!s.text || !s.label || s.text.length < minLen) continue;
      const key = s.text.slice(0, 100) + "|" + s.label;
      if (seen.has(key)) continue;
      seen.add(key);
      samples.push(s);
    }
  }
  return samples;
}

function runDistribution() {
  const samples = loadDatasets("public/datasets");
  const aiSamples = samples.filter(s => s.label.toLowerCase() === "ai");
  const humanSamples = samples.filter(s => s.label.toLowerCase() === "human");

  console.log("═".repeat(80));
  console.log("  UNROBOT V2 — DISTRIBUTION DES SCORES");
  console.log("═".repeat(80));
  console.log(`  IA: ${aiSamples.length} | Humain: ${humanSamples.length} | Total: ${samples.length}`);

  // Analyser tous les échantillons
  interface ScoreRecord {
    label: string;
    score: number;
    classification: string;
    aiScore: number;
    forensicsScore: number;
    perfectionScore: number;
    humanProb: number;
  }
  const records: ScoreRecord[] = [];

  for (const s of samples) {
    const r = analyzeText(s.text);
    records.push({
      label: s.label.toLowerCase(),
      score: r.score,
      classification: r.classification,
      aiScore: r.score,
      forensicsScore: (r as any).forensicsScore ?? 0,
      perfectionScore: (r as any).perfectionScore ?? 0,
      humanProb: (r as any).humanizationDetection?.probability ?? 0,
    });
  }

  // Bucket distribution par tranche de 5 points
  const BUCKET_SIZE = 5;
  const buckets: Record<string, { ai: number; human: number; classifications: Record<string, number> }> = {};

  for (const r of records) {
    const bucketKey = `${Math.floor(r.score / BUCKET_SIZE) * BUCKET_SIZE}-${Math.floor(r.score / BUCKET_SIZE) * BUCKET_SIZE + BUCKET_SIZE - 1}`;
    if (!buckets[bucketKey]) buckets[bucketKey] = { ai: 0, human: 0, classifications: {} };
    buckets[bucketKey][r.label === "ai" ? "ai" : "human"]++;
    buckets[bucketKey].classifications[r.classification] = (buckets[bucketKey].classifications[r.classification] || 0) + 1;
  }

  // Afficher distribution
  console.log(`\n${"═".repeat(80)}`);
  console.log("  DISTRIBUTION PAR BUCKET DE ${BUCKET_SIZE} POINTS");
  console.log("═".repeat(80));
  console.log(`  ${"Bucket".padEnd(12)} ${"IA".padStart(4)} ${"Humain".padStart(8)} ${"Total".padStart(7)}  Classifications`);
  console.log(`  ${"─".repeat(72)}`);

  const sortedKeys = Object.keys(buckets).sort((a, b) => {
    return parseInt(a.split("-")[0]) - parseInt(b.split("-")[0]);
  });

  for (const key of sortedKeys) {
    const b = buckets[key];
    const total = b.ai + b.human;
    const classStr = Object.entries(b.classifications)
      .map(([k, v]) => `${k}:${v}`)
      .join(", ");
    console.log(`  ${key.padEnd(12)} ${String(b.ai).padStart(4)} ${String(b.human).padStart(8)} ${String(total).padStart(7)}  ${classStr}`);
  }

  // Zone de chevauchement
  console.log(`\n${"═".repeat(80)}`);
  console.log("  ZONE DE CHEVAUCHEMENT (IA ET HUMAIN PRÉSENTS DANS MÊME BUCKET)");
  console.log("═".repeat(80));

  let overlapTotal = 0;
  let overlapAI = 0;
  let overlapHuman = 0;
  for (const key of sortedKeys) {
    const b = buckets[key];
    if (b.ai > 0 && b.human > 0) {
      overlapTotal += b.ai + b.human;
      overlapAI += b.ai;
      overlapHuman += b.human;
      const classStr = Object.entries(b.classifications)
        .map(([k, v]) => `${k}:${v}`)
        .join(", ");
      console.log(`  ${key.padEnd(12)} IA=${b.ai} Humain=${b.human} → ${classStr}`);
    }
  }

  console.log(`\n  Total chevauchement: ${overlapTotal} textes (IA: ${overlapAI}, Humain: ${overlapHuman})`);

  // Stats détaillées pour la zone 30-60
  console.log(`\n${"═".repeat(80)}`);
  console.log("  DÉTAIL ZONE AMBIGUË (score 25-55) — CANDIDATS 'INDÉTERMINÉ'");
  console.log("═".repeat(80));

  const ambiguous = records.filter(r => r.score >= 25 && r.score <= 55);
  const ambAI = ambiguous.filter(r => r.label === "ai");
  const ambHuman = ambiguous.filter(r => r.label === "human");

  console.log(`  Textes dans la zone: ${ambiguous.length} (IA: ${ambAI.length}, Humain: ${ambHuman.length})`);
  console.log(`  IA classées "human" (futur indéterminé): ${ambAI.filter(r => r.classification === "human").length}`);
  console.log(`  Humain classées "human" (correct): ${ambHuman.filter(r => r.classification === "human").length}`);
  console.log(`  Humain classées "ai" (faux positifs): ${ambHuman.filter(r => r.classification !== "human").length}`);

  // Simulation: si on met 25-55 en "indeterminate"
  console.log(`\n${"═".repeat(80)}`);
  console.log("  SIMULATION F1 AVEC 'INDÉTERMINÉ' (score 25-55 exclu du calcul)");
  console.log("═".repeat(80));

  let simTP = 0, simFP = 0, simFN = 0, simTN = 0;
  let excluded = 0;

  for (const r of records) {
    if (r.score >= 25 && r.score <= 55) {
      excluded++;
      continue;
    }
    const predictedAI = r.classification === "ai" || r.classification === "ai_humanized" || r.classification === "ai_paraphrased";
    if (r.label === "ai" && predictedAI) simTP++;
    else if (r.label === "human" && !predictedAI) simTN++;
    else if (r.label === "human" && predictedAI) simFP++;
    else if (r.label === "ai" && !predictedAI) simFN++;
  }

  const simPrecision = simTP + simFP > 0 ? (simTP / (simTP + simFP)) * 100 : 0;
  const simRecall = simTP + simFN > 0 ? (simTP / (simTP + simFN)) * 100 : 0;
  const simF1 = simPrecision + simRecall > 0 ? (2 * simPrecision * simRecall) / (simPrecision + simRecall) : 0;
  const simAccuracy = ((simTP + simTN) / (simTP + simTN + simFP + simFN)) * 100;

  console.log(`  Exclus (indéterminé): ${excluded} textes`);
  console.log(`  TP: ${simTP} | FP: ${simFP} | FN: ${simFN} | TN: ${simTN}`);
  console.log(`  Précision: ${simPrecision.toFixed(1)}%`);
  console.log(`  Rappel:    ${simRecall.toFixed(1)}%`);
  console.log(`  F1-IA:     ${simF1.toFixed(1)}%`);
  console.log(`  Accuracy:  ${simAccuracy.toFixed(1)}%`);

  // Trouver le seuil optimal
  console.log(`\n${"═".repeat(80)}`);
  console.log("  RECHERCHE DU SEUIL OPTIMAL POUR 'INDÉTERMINÉ'");
  console.log("═".repeat(80));
  console.log(`  ${"Zone".padEnd(18)} ${"Exclus".padStart(7)} ${"F1".padStart(10)} ${"Préc".padStart(10)} ${"Rappel".padStart(10)} ${"Acc".padStart(10)}`);
  console.log(`  ${"─".repeat(65)}`);

  for (let low = 15; low <= 40; low += 5) {
    for (let high = low + 15; high <= 65; high += 5) {
      let tTP = 0, tFP = 0, tFN = 0, tTN = 0, tEx = 0;
      for (const r of records) {
        if (r.score >= low && r.score <= high) { tEx++; continue; }
        const pAI = r.classification === "ai" || r.classification === "ai_humanized" || r.classification === "ai_paraphrased";
        if (r.label === "ai" && pAI) tTP++;
        else if (r.label === "human" && !pAI) tTN++;
        else if (r.label === "human" && pAI) tFP++;
        else if (r.label === "ai" && !pAI) tFN++;
      }
      const p = tTP + tFP > 0 ? (tTP / (tTP + tFP)) * 100 : 0;
      const rc = tTP + tFN > 0 ? (tTP / (tTP + tFN)) * 100 : 0;
      const f = p + rc > 0 ? (2 * p * rc) / (p + rc) : 0;
      const a = ((tTP + tTN) / (tTP + tTN + tFP + tFN)) * 100;
      console.log(`  [${String(low).padStart(2)}-${String(high).padStart(2)}]        ${String(tEx).padStart(5)}  ${f.toFixed(1).padStart(8)}% ${p.toFixed(1).padStart(8)}% ${rc.toFixed(1).padStart(8)}% ${a.toFixed(1).padStart(8)}%`);
    }
  }
}

runDistribution();