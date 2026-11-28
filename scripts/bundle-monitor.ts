/**
 * Bundle Size Monitor — Vérifie les seuils de taille du build Vite.
 *
 * Usage: npx tsx scripts/bundle-monitor.ts
 *
 * Seuils configurables via le tableau THRESHOLDS_KB ci-dessous.
 * Le script échoue (exit 1) si un seuil est dépassé.
 */

import { execSync } from "child_process";
import { existsSync, readdirSync, statSync, writeFileSync } from "fs";
import { join } from "path";

const ROOT = join(import.meta.dirname, "..");
const DIST_DIR = join(ROOT, "dist");

/* ── Seuils (KB bruts, pas gzip) ─────────────────────────────────── */

const THRESHOLDS_KB: Record<string, number> = {
  "onnx": 15_000,   // ONNX runtime — exceptionnellement gros
  "vendor-react": 200,  // React + React DOM
  "vendor-radix": 120,   // Radix UI primitives
  "vendor-router": 25,   // React Router
  "vendor-tanstack": 30, // TanStack Query
  "index": 450,     // Code applicatif principal (LIC + 17 modules + UI)
  "other": 200,     // Workers + lazy chunks
};

const TOTAL_APP_THRESHOLD_KB = 1_200; // Seuil total hors ONNX

/* ── Types ───────────────────────────────────────────────────────── */

interface ChunkInfo {
  name: string;
  category: string;
  sizeBytes: number;
  sizeKB: number;
}

interface BundleReport {
  timestamp: string;
  totalSizeKB: number;
  totalSizeMB: number;
  appSizeKB: number; // hors ONNX
  chunks: ChunkInfo[];
  warnings: string[];
  thresholdPass: boolean;
}

/* ── Helpers ─────────────────────────────────────────────────────── */

function classifyChunk(name: string): string {
  if (name.includes("onnx")) return "onnx";
  if (name.includes("vendor")) return "vendor";
  if (name === "index.js" || name.includes("index-")) return "index";
  return "other";
}

function getChunks(dir: string): ChunkInfo[] {
  const assetsDir = join(dir, "assets");
  if (!existsSync(assetsDir)) return [];

  const chunks: ChunkInfo[] = [];
  for (const file of readdirSync(assetsDir)) {
    if (!file.endsWith(".js") && !file.endsWith(".css")) continue;
    const stat = statSync(join(assetsDir, file));
    const sizeBytes = stat.size;
    chunks.push({
      name: file,
      category: classifyChunk(file),
      sizeBytes,
      sizeKB: Math.round(sizeBytes / 1024),
    });
  }
  return chunks.sort((a, b) => b.sizeBytes - a.sizeBytes);
}

/* ── Main ────────────────────────────────────────────────────────── */

console.log("  Bundle Size Monitor — UnRobot V2\n");

// Build
console.log("  Build en cours...");
try {
  execSync("npx vite build", { cwd: ROOT, stdio: "pipe" });
  console.log("  Build OK\n");
} catch {
  console.error("  Build echoue — impossible de monitorer le bundle.");
  process.exit(1);
}

const chunks = getChunks(DIST_DIR);
if (chunks.length === 0) {
  console.error("  Aucun chunk trouve dans dist/assets/.");
  process.exit(1);
}

const report: BundleReport = {
  timestamp: new Date().toISOString(),
  totalSizeKB: 0,
  totalSizeMB: 0,
  appSizeKB: 0,
  chunks,
  warnings: [],
  thresholdPass: true,
};

console.log(`  ${"Chunk".padEnd(42)} ${"Taille".padStart(10)}  Seuil    OK?`);
console.log(`  ${"─".repeat(72)}`);

for (const chunk of chunks) {
  const threshold = THRESHOLDS_KB[chunk.category] ?? THRESHOLDS_KB["other"];
  const passes = chunk.sizeKB <= threshold;

  if (!passes) {
    report.warnings.push(
      `${chunk.name}: ${chunk.sizeKB} KB > seuil ${threshold} KB [${chunk.category}]`
    );
    report.thresholdPass = false;
  }

  console.log(
    `  ${chunk.name.padEnd(42)} ${String(chunk.sizeKB + " KB").padStart(10)}  ${String(threshold + " KB").padStart(8)}  ${passes ? "OK" : "DEPASSE"}`
  );

  report.totalSizeKB += chunk.sizeKB;
  if (chunk.category !== "onnx") report.appSizeKB += chunk.sizeKB;
}

report.totalSizeMB = +(report.totalSizeKB / 1024).toFixed(2);

console.log(`  ${"─".repeat(72)}`);
const appPasses = report.appSizeKB <= TOTAL_APP_THRESHOLD_KB;
console.log(
  `  ${"TOTAL app (hors ONNX)".padEnd(42)} ${String(report.appSizeKB + " KB").padStart(10)}  ${TOTAL_APP_THRESHOLD_KB} KB  ${appPasses ? "OK" : "DEPASSE"}`
);
console.log(
  `  ${"TOTAL tout compris".padEnd(42)} ${String(report.totalSizeKB + " KB").padStart(10)}`
);
console.log(
  `  ${"TOTAL (MB)".padEnd(42)} ${String(report.totalSizeMB + " MB").padStart(10)}`
);

// Warnings
if (report.warnings.length > 0) {
  console.log(`\n  Alertes:`);
  for (const w of report.warnings) console.log(`    - ${w}`);
}

// Recommendations
console.log(`\n  Recommandations:`);
if (report.appSizeKB > 300) {
  console.log(`    -> Envisager le code splitting par route (React.lazy)`);
}
if (chunks.some(c => c.name.includes("index") && c.sizeKB > 200)) {
  console.log(`    -> Extraire Recharts/lodash en chunks separes (manualChunks)`);
}
if (report.thresholdPass && appPasses) {
  console.log(`    -> Bundle optimal, aucune action necessaire.`);
}

// Save JSON report
writeFileSync(join(DIST_DIR, "bundle-report.json"), JSON.stringify(report, null, 2));
console.log(`\n  Rapport JSON: dist/bundle-report.json`);

if (!report.thresholdPass || !appPasses) {
  console.log(`\n  ECHEC: un ou plusieurs seuils depasses.`);
  process.exit(1);
}

console.log(`\n  SUCCES: tous les seuils respectes.`);