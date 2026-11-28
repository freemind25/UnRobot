#!/usr/bin/env node
/**
 * Stryker single-file runner — saves results incrementally to JSON.
 * Usage: node scripts/stryker-single.js <file> [id]
 */
import { execSync } from "child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const file = process.argv[2];
const id = process.argv[3] || file.split("/").pop()?.replace(".ts", "") || "unknown";
if (!file) { console.error("Usage: node scripts/stryker-single.js <file> [id]"); process.exit(1); }

const REPORT_DIR = join(process.cwd(), "reports", "stryker-capstone");
const RESULTS_FILE = join(REPORT_DIR, "results.json");
mkdirSync(REPORT_DIR, { recursive: true });

// Load existing results
let results = [];
if (existsSync(RESULTS_FILE)) {
  try { results = JSON.parse(readFileSync(RESULTS_FILE, "utf-8")).results || []; } catch {}
}

console.log(`\n━━━ ${id} ━━━`);
const start = Date.now();
let score = null, killed = 0, survived = 0, noCov = 0, total = 0, error = null;

try {
  const output = execSync(
    `npx stryker run --mutate "${file}" --reporters clear-text --timeoutMS 20000 --concurrency 4 --tempDirName ".stryker-tmp-cap" --coverageAnalysis "all"`,
    { cwd: process.cwd(), encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"], timeout: 540000 }
  );
  const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
  score = scoreMatch ? parseFloat(scoreMatch[1]) : null;
  const t = output.match(/All files\s*\|\s*[\d.]+\s*\|\s*[\d.]+\s*\|\s*(\d+)\s*\|\s*\d+\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*\d+/);
  if (t) { total = parseInt(t[1]); killed = parseInt(t[2]); survived = parseInt(t[3]); noCov = parseInt(t[4]); }
  console.log(`  Score: ${score ?? "N/A"} | ${killed}k/${survived}s/${noCov}nc | ${((Date.now() - start) / 1000).toFixed(0)}s`);
} catch (e) {
  const output = (e || {}).stdout || "";
  const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
  score = scoreMatch ? parseFloat(scoreMatch[1]) : null;
  const t = output.match(/All files\s*\|\s*[\d.]+\s*\|\s*[\d.]+\s*\|\s*(\d+)\s*\|\s*\d+\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*\d+/);
  if (t) { total = parseInt(t[1]); killed = parseInt(t[2]); survived = parseInt(t[3]); noCov = parseInt(t[4]); }
  if (score === null) { error = "timeout/error"; console.log(`  ÉCHEC (${((Date.now() - start) / 1000).toFixed(0)}s)`); }
  else { console.log(`  Score: ${score} | ${killed}k/${survived}s/${noCov}nc | ${((Date.now() - start) / 1000).toFixed(0)}s`); }
}

// Update results
const idx = results.findIndex(r => r.id === id);
const entry = { id, file, score, killed, survived, noCov, total, duration: Math.round((Date.now() - start) / 1000), error };
if (idx >= 0) results[idx] = entry; else results.push(entry);

const scored = results.filter(r => r.score !== null);
const summary = {
  timestamp: new Date().toISOString(),
  avgScore: scored.length ? scored.reduce((s, r) => s + (r.score || 0), 0) / scored.length : 0,
  filesAbove70: results.filter(r => r.score !== null && r.score >= 70).length,
  results,
};
writeFileSync(RESULTS_FILE, JSON.stringify(summary, null, 2), "utf-8");
console.log(`  → ${RESULTS_FILE} (${results.length} fichiers)`);
try { execSync("rm -rf .stryker-tmp-cap", { cwd: process.cwd() }); } catch {}