/**
 * Calibration per-langue — structuralUniformity
 *
 * Calcule les seuils optimaux séparés pour FR, EN, AR.
 * Le modèle détecte des propriétés structurelles différentes par langue.
 *
 * Usage: npx tsx scripts/calibrate-per-language.ts
 */
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';

const HEADING_RE = /^(#{1,6})\s+.+/gm;
const BULLET_RE = /^\s*[-*]\s+/gm;
const NUMBERED_LIST_RE = /^\s*\d+[.)]\s+/gm;
const TABLE_ROW_RE = /^\s*\|.+?\|\s*$/gm;
const TABLE_SEP_RE = /^\s*\|[\s\-:|]+\|\s*$/gm;
const LATEX_RE = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g;

interface Signals { paraCV: number; headingGapCV: number; sentCV: number; paraCount: number; hasStructure: boolean; elementTypes: number; }

function extractSignals(text: string): Signals | null {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  if (words.length < 50) return null;

  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(p => p.length > 0 && !p.startsWith('#'));
  const paraLengths = paragraphs.map(p => p.split(/\s+/).length);
  const paraCount = paraLengths.length;

  let paraCV = 0;
  if (paraCount >= 3) {
    const avg = paraLengths.reduce((a, b) => a + b, 0) / paraCount;
    if (avg > 0) { const v = paraLengths.reduce((a, b) => a + (b - avg) ** 2, 0) / paraCount; paraCV = Math.sqrt(v) / avg; }
  }

  const hPos: number[] = [];
  let sf = 0;
  const hRe = /^(#{1,6})\s+.+/m;
  while (sf < text.length) { const sub = text.substring(sf); const m = sub.match(hRe); if (!m) break; hPos.push(sf + m.index!); sf += m.index! + m[0].length; }
  let headingGapCV = 0;
  if (hPos.length >= 3) {
    const gaps: number[] = []; for (let i = 1; i < hPos.length; i++) gaps.push(hPos[i]! - hPos[i - 1]!);
    const ag = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    if (ag > 0) { const gv = gaps.reduce((a, b) => a + (b - ag) ** 2, 0) / gaps.length; headingGapCV = Math.sqrt(gv) / ag; }
  }

  const sentCVs: number[] = [];
  for (const para of paragraphs) {
    const sents = para.split(/[.!?؟]+/).filter(s => s.trim().length > 0);
    if (sents.length < 3) continue;
    const lens = sents.map(s => s.trim().split(/\s+/).length);
    const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
    if (avg > 0) { const v = lens.reduce((a, b) => a + (b - avg) ** 2, 0) / lens.length; sentCVs.push(Math.sqrt(v) / avg); }
  }
  const sentCV = sentCVs.length > 0 ? sentCVs.reduce((a, b) => a + b, 0) / sentCVs.length : 0;

  const bc = (text.match(BULLET_RE) || []).length, nc = (text.match(NUMBERED_LIST_RE) || []).length;
  const tr = (text.match(TABLE_ROW_RE) || []).length, ts = (text.match(TABLE_SEP_RE) || []).length;
  const fc = (text.match(LATEX_RE) || []).length, hm = (text.match(HEADING_RE) || []).length;
  const hasStructure = hm > 0 || bc > 0 || nc > 0 || tr > 0 || fc > 0;
  const elementTypes = [hm > 0 ? 1 : 0, bc > 0 ? 1 : 0, nc > 0 ? 1 : 0, (tr - ts) > 2 ? 1 : 0, fc > 0 ? 1 : 0].reduce((a, b) => a + b, 0);

  return { paraCV, headingGapCV, sentCV, paraCount, hasStructure, elementTypes };
}

function correctedScore(s: Signals): number {
  let pts = 0;
  if (s.paraCV > 0.5) pts += 30;
  else if (s.paraCV > 0.3) pts += 15;
  else if (s.paraCV > 0 && s.paraCV < 0.1) pts -= 10;
  if (s.headingGapCV > 0 && s.headingGapCV < 0.2) pts += 15;
  else if (s.headingGapCV < 0.4) pts += 8;
  if (s.sentCV > 0 && s.sentCV < 0.3) pts += 20;
  else if (s.sentCV < 0.45) pts += 10;
  if (!s.hasStructure && s.paraCount > 4) pts += 15;
  if (s.elementTypes >= 3) pts -= 10;
  return Math.max(0, Math.min(100, pts));
}

function mean(a: number[]) { return a.reduce((x, y) => x + y, 0) / a.length; }
function sd(a: number[]) { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); }
function cd(a: number[], b: number[]) { const p = Math.sqrt((sd(a) ** 2 + sd(b) ** 2) / 2); return p === 0 ? 0 : Math.abs(mean(a) - mean(b)) / p; }

interface Entry { text: string; corpusId?: string; source?: string; language?: string; }

function main() {
  console.log('═'.repeat(72));
  console.log('  CALIBRATION PER-LANGUAGE: modStructuralUniformity');
  console.log('═'.repeat(72));

  const dir = 'datasets/v3';
  const files = readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('manifest') && !f.includes('structure') && !f.includes('calibration'));

  // Load all entries grouped by language
  const langData: Record<string, { ai: Signals[]; human: Signals[] }> = {};

  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(dir, file), 'utf-8'));
    const items: Entry[] = Array.isArray(raw) ? raw : [raw];
    for (const e of items) {
      if (!e.text || e.text.length < 150) continue;
      const sig = extractSignals(e.text);
      if (!sig) continue;
      const lang = e.language || 'en';
      if (!langData[lang]) langData[lang] = { ai: [], human: [] };
      const isAI = e.corpusId?.startsWith('S-004') || e.corpusId?.startsWith('S-005')
        || ((e.corpusId?.startsWith('S-006') || e.corpusId?.startsWith('S-007') || e.corpusId?.startsWith('S-008')) && e.source === 'ai');
      if (isAI) langData[lang]!.ai.push(sig);
      else langData[lang]!.human.push(sig);
    }
  }

  const results: Record<string, any> = {};

  for (const [lang, data] of Object.entries(langData).sort()) {
    const { ai, human } = data;
    console.log(`\n── ${lang.toUpperCase()} ──`);
    console.log(`   AI: ${ai.length}, Human: ${human.length}`);

    if (ai.length < 20 || human.length < 20) {
      console.log('   ⚠ Not enough data, skipping');
      continue;
    }

    const aiScores = ai.map(correctedScore);
    const huScores = human.map(correctedScore);
    const d = cd(aiScores, huScores);

    console.log(`   AI:     mean=${mean(aiScores).toFixed(2)} std=${sd(aiScores).toFixed(2)}`);
    console.log(`   Human:  mean=${mean(huScores).toFixed(2)} std=${sd(huScores).toFixed(2)}`);
    console.log(`   Cohen's d = ${d.toFixed(3)}`);

    // Find best threshold
    let bestF1 = 0, bestTh = 0, bestP = 0, bestR = 0;
    for (let th = 0; th <= 80; th += 2) {
      let tp = 0, fp = 0, fn = 0;
      for (const s of aiScores) { if (s >= th) tp++; else fn++; }
      for (const s of huScores) { if (s >= th) fp++; }
      const p = tp + fp > 0 ? tp / (tp + fp) : 0;
      const r = tp + fn > 0 ? tp / (tp + fn) : 0;
      const f1 = p + r > 0 ? 2 * p * r / (p + r) : 0;
      if (f1 > bestF1) { bestF1 = f1; bestTh = th; bestP = p; bestR = r; }
    }
    console.log(`   Best: threshold=${bestTh} F1=${bestF1.toFixed(3)} P=${bestP.toFixed(3)} R=${bestR.toFixed(3)}`);

    // Signal analysis
    results[lang] = {
      aiCount: ai.length,
      humanCount: human.length,
      cohensD: Math.round(d * 1000) / 1000,
      bestThreshold: bestTh,
      bestF1: Math.round(bestF1 * 1000) / 1000,
      bestPrecision: Math.round(bestP * 1000) / 1000,
      bestRecall: Math.round(bestR * 1000) / 1000,
      signals: {
        aiParaCV: Math.round(mean(ai.map(s => s.paraCV)) * 1000) / 1000,
        huParaCV: Math.round(mean(human.map(s => s.paraCV)) * 1000) / 1000,
        aiSentCV: Math.round(mean(ai.map(s => s.sentCV)) * 1000) / 1000,
        huSentCV: Math.round(mean(human.map(s => s.sentCV)) * 1000) / 1000,
        aiHeadGapCV: Math.round(mean(ai.map(s => s.headingGapCV)) * 1000) / 1000,
        huHeadGapCV: Math.round(mean(human.map(s => s.headingGapCV)) * 1000) / 1000,
      }
    };
  }

  // Save
  writeFileSync('datasets/v3/calibration-per-language.json', JSON.stringify({
    timestamp: new Date().toISOString(),
    metric: 'structuralUniformity',
    languages: results,
  }, null, 2));
  console.log(`\n   Saved to datasets/v3/calibration-per-language.json`);
}

main();