#!/usr/bin/env node
/**
 * Stryker Mutation Testing — Script de lancement pour UnRobot.
 *
 * Ce script permet de lancer Stryker par lots avec des timeouts adaptés.
 * Usage :
 *   node scripts/stryker-run.js              # Tous les modules
 *   node scripts/stryker-run.js --batch 1    # Batch 1 uniquement
 *   node scripts/stryker-run.js --quick      # 5 fichiers clés, rapide
 */

import { execSync } from "child_process";

const BATCHES = [
  {
    name: "Core Analysis Modules (batch 1)",
    files: "src/lib/modSentenceVariation.ts,src/lib/modLexicalRichness.ts,src/lib/modRepetition.ts,src/lib/modParagraphBalance.ts,src/lib/modTransitionDensity.ts",
    timeout: 480000,
  },
  {
    name: "Core Analysis Modules (batch 2)",
    files: "src/lib/modEntropy.ts,src/lib/modCompressionRatio.ts,src/lib/modZipf.ts,src/lib/modPassiveVoice.ts,src/lib/modPerfection.ts",
    timeout: 480000,
  },
  {
    name: "Advanced Analysis Modules",
    files: "src/lib/modVoice.ts,src/lib/modPerplexity.ts,src/lib/modDepth.ts,src/lib/modStructure.ts,src/lib/modPersonalization.ts,src/lib/modParaphrase.ts,src/lib/modStyle.ts",
    timeout: 480000,
  },
  {
    name: "Plugins & Knowledge",
    files: "src/lib/plugins/engine.ts,src/lib/plugins/builtin/sentiment.ts,src/lib/plugins/builtin/readability.ts,src/lib/knowledge/metrics.ts,src/lib/knowledge/types.ts",
    timeout: 480000,
  },
  {
    name: "Engines & Utilities",
    files: "src/lib/cleaner.ts,src/lib/utils.ts,src/lib/patternEngine.ts,src/lib/fixEngine.ts,src/lib/diffEngine.ts",
    timeout: 480000,
  },
];

const QUICK_FILES = "src/lib/cleaner.ts,src/lib/utils.ts,src/lib/modSentenceVariation.ts,src/lib/modLexicalRichness.ts,src/lib/plugins/engine.ts";

// ── Parse args ──────────────────────────────────────────────────────

const args = process.argv.slice(2);
const batchNum = args.includes("--batch") ? parseInt(args[args.indexOf("--batch") + 1] ?? "0", 10) : 0;
const quick = args.includes("--quick");

// ── Run ─────────────────────────────────────────────────────────────

console.log("╔══════════════════════════════════════════════════╗");
console.log("║     UnRobot — Stryker Mutation Testing          ║");
console.log("╚══════════════════════════════════════════════════╝\n");

const batches = quick ? [{ name: "Quick Scan", files: QUICK_FILES, timeout: 300000 }] : BATCHES;
const toRun = batchNum > 0 ? [batches[batchNum - 1]] : batches;
const startAll = Date.now();

for (const batch of toRun) {
  if (!batch) {
    console.error(`Batch ${batchNum} introuvable`);
    process.exit(1);
  }

  console.log(`\n━━━ ${batch.name} ━━━`);
  console.log(`Fichiers : ${batch.files}`);
  console.log(`Timeout : ${batch.timeout / 1000}s\n`);

  const start = Date.now();
  try {
    const output = execSync(
      `npx stryker run --mutate "${batch.files}" --reporters clear-text,html --timeoutMS 30000 --concurrency 3`,
      {
        cwd: process.cwd(),
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: batch.timeout,
        env: { ...process.env },
      },
    );

    // Extract mutation score
    const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
    const score = scoreMatch ? scoreMatch[1] : "N/A";
    console.log(`\n✅ ${batch.name}: Mutation Score = ${score} (${((Date.now() - start) / 1000).toFixed(0)}s)`);
  } catch (e: any) {
    const output = e.stdout ?? "";
    const scoreMatch = output.match(/Mutation score.*?(\d+\.\d+)/);
    const score = scoreMatch ? scoreMatch[1] : "ÉCHEC";

    console.log(`\n⚠️  ${batch.name}: Score = ${score} (${((Date.now() - start) / 1000).toFixed(0)}s)`);

    if (!scoreMatch) {
      console.log("   Erreur de configuration — consultez les logs ci-dessus");
    }
  }
}

console.log(`\n═══ Terminé en ${((Date.now() - startAll) / 1000).toFixed(0)}s ═══`);
console.log("Rapport HTML : reports/mutation/index.html");