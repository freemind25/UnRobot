#!/usr/bin/env node
/**
 * Stryker PLI Capstone — Run targeted mutation testing on 10 critical files.
 * Writes results to /home/z/my-project/reports/stryker-capstone.json
 */
import { execSync } from "child_process";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const TARGETS = [
  { id: "modLexicalRichness", file: "src/lib/modLexicalRichness.ts", priority: "P2", lines: 33 },
  { id: "modSentenceVariation", file: "src/lib/modSentenceVariation.ts", priority: "P2", lines: 73 },
  { id: "patternEngine", file: "src/lib/patternEngine.ts", priority: "P1", lines: 90 },
  { id: "forensicsEngine", file: "src/lib/forensicsEngine.ts", priority: "P1", lines: 237 },
  { id: "fixEngine", file: "src/lib/fixEngine.ts", priority: "P2", lines: 368 },
  { id: "humanizationDetector", file: "src/lib/humanizationDetector.ts", priority: "P0", lines: 462 },
  { id: "multiAuthor", file: "src/lib/multiAuthor.ts", priority: "P1", lines: 567 },
  { id: "adaptiveHumanizer", file: "src/lib/adaptiveHumanizer.ts", priority: "P1", lines: 315 },
  { id: "textAnalysis", file: "src/lib/textAnalysis.ts", priority: "P0", lines: 418 },
  { id: "humanizer", file: "src/lib/humanizer.ts", priority: "P0", lines: 1122 },
];

const REPORT_DIR = join(process.cwd(), "reports", "stryker-capstone");
const RESULTS_FILE = join(REPORT_DIR, "results.json");

mkdirSync(REPORT_DIR, { recursive: true });

const results = [];
const startAll = Date.now();

for (const target of TARGETS) {
  console.log(`\n━━━ [${target.priority}] ${target.id} (${target.lines}L) ━━━`);

  const start = Date.now();
  let score = null;
  let killed = 0, survived = 0, noCov = 0, total = 0, covered = 0;
  let error = null;

  try {
    const output = execSync(
      `npx stryker run --mutate "${target.file}" --reporters clear-text --timeoutMS 20000 --concurrency 4 --tempDirName ".stryker-tmp-cap"`,
      {
        cwd: process.cwd(),
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 600000, // 10 min per file
      }
    );

    // Parse score
    const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
    score = scoreMatch ? parseFloat(scoreMatch[1]) : null;

    // Parse table
    const tableMatch = output.match(/All files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)/);
    if (tableMatch) {
      total = parseInt(tableMatch[3]);
      killed = parseInt(tableMatch[4]);
      survived = parseInt(tableMatch[5]);
      noCov = parseInt(tableMatch[6]);
      covered = parseInt(tableMatch[2]) ? Math.round(parseFloat(tableMatch[2]) * total / 100) : 0;
    }

    console.log(`  ✅ Score: ${score ?? "N/A"} | ${killed}k/${survived}s/${noCov}nc | ${((Date.now() - start) / 1000).toFixed(0)}s`);
  } catch (e) {
    const output = e.stdout ?? "";
    const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
    score = scoreMatch ? parseFloat(scoreMatch[1]) : null;

    const tableMatch = output.match(/All files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)/);
    if (tableMatch) {
      total = parseInt(tableMatch[3]);
      killed = parseInt(tableMatch[4]);
      survived = parseInt(tableMatch[5]);
      noCov = parseInt(tableMatch[6]);
    }

    if (score === null) {
      error = "Timeout or config error";
      console.log(`  ⚠️  ÉCHEC: ${error} (${((Date.now() - start) / 1000).toFixed(0)}s)`);
    } else {
      console.log(`  ⚠️  Score: ${score} (break threshold) | ${killed}k/${survived}s/${noCov}nc | ${((Date.now() - start) / 1000).toFixed(0)}s`);
    }
  }

  results.push({
    id: target.id,
    file: target.file,
    priority: target.priority,
    lines: target.lines,
    score,
    killed,
    survived,
    noCov,
    total,
    covered,
    duration: Math.round((Date.now() - start) / 1000),
    error,
  });

  // Clean temp dir for next run
  try { execSync("rm -rf .stryker-tmp-cap", { cwd: process.cwd() }); } catch {}
}

// Write results
const summary = {
  timestamp: new Date().toISOString(),
  totalDuration: Math.round((Date.now() - startAll) / 1000),
  avgScore: results.filter(r => r.score !== null).reduce((s, r) => s + (r.score || 0), 0) / Math.max(1, results.filter(r => r.score !== null).length),
  filesAbove70: results.filter(r => r.score !== null && r.score >= 70).length,
  filesBelow70: results.filter(r => r.score !== null && r.score < 70).length,
  filesFailed: results.filter(r => r.error).length,
  results,
};

writeFileSync(RESULTS_FILE, JSON.stringify(summary, null, 2), "utf-8");
console.log(`\n═══ RÉSUMÉ ═══`);
console.log(`Durée totale: ${summary.totalDuration}s`);
console.log(`Score moyen: ${summary.avgScore.toFixed(1)}%`);
console.log(`Fichiers >= 70%: ${summary.filesAbove70}/${results.length}`);
console.log(`Fichiers < 70%: ${summary.filesBelow70}`);
console.log(`Échecs: ${summary.filesFailed}`);
console.log(`\nRésultats détaillés: ${RESULTS_FILE}`);