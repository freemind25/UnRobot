#!/usr/bin/env tsx
/**
 * UnRobot CLI — Outil d'analyse et d'humanisation de texte en ligne de commande.
 *
 * Usage :
 *   npx tsx src/cli/index.ts <fichier.txt>
 *   npx tsx src/cli/index.ts --humanize <fichier.txt>
 *   cat texte.txt | npx tsx src/cli/index.ts --format=json
 *   npx tsx src/cli/index.ts --score-only <fichier.txt>
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import * as readline from "node:readline";

// ── Types locaux (miroir pour éviter les imports circulaires) ──────

interface Flags {
  humanize: boolean;
  forensics: boolean;
  format: "json" | "text";
  scoreOnly: boolean;
  help: boolean;
  file?: string;
}

// ── Parsing des arguments ──────────────────────────────────────────

function parseArgs(argv: string[]): Flags {
  const flags: Flags = {
    humanize: false,
    forensics: false,
    format: "json",
    scoreOnly: false,
    help: false,
  };

  const positional: string[] = [];

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    // Gérer le format --key=value
    let key = arg;
    let value: string | undefined;
    if (arg.startsWith("--") && arg.includes("=")) {
      const eq = arg.indexOf("=");
      key = arg.slice(0, eq);
      value = arg.slice(eq + 1);
    }

    switch (key) {
      case "--humanize":
        flags.humanize = true;
        break;
      case "--forensics":
        flags.forensics = true;
        break;
      case "--format": {
        const fmt = value ?? (argv[++i] as string | undefined);
        flags.format = (fmt as "json" | "text") ?? "json";
        if (flags.format !== "json" && flags.format !== "text") {
          console.error(`❌ Format non reconnu : "${flags.format}". Utilisez "json" ou "text".`);
          process.exit(1);
        }
        break;
      }
      case "--score-only":
        flags.scoreOnly = true;
        break;
      case "--help":
        flags.help = true;
        break;
      default:
        if (key.startsWith("-")) {
          console.error(`❌ Option inconnue : "${key}"`);
          process.exit(1);
        }
        positional.push(arg);
    }
  }

  flags.file = positional[0];
  return flags;
}

// ── Message d'aide ─────────────────────────────────────────────────

const HELP = `
╔══════════════════════════════════════════════════════════════╗
║                    UnRobot CLI v0.1.0                       ║
║       Détecteur d'IA et humaniseur de texte                 ║
╚══════════════════════════════════════════════════════════════╝

Utilisation :
  unrobot <fichier>              Analyser un fichier texte
  unrobot <fichier> --humanize   Analyser puis humaniser le texte
  cat fichier | unrobot          Analyser le texte depuis stdin

Options :
  --humanize       Active également l'humanisation du texte
  --forensics      Inclut les données forensiques dans le résultat
  --format=<fmt>   Format de sortie : "json" (défaut) ou "text"
  --score-only     Affiche uniquement le score IA (0-100)
  --help           Affiche ce message d'aide

Exemples :
  npx tsx src/cli/index.ts fichier.txt
  npx tsx src/cli/index.ts --humanize --format=text fichier.txt
  cat texte.txt | npx tsx src/cli/index.ts --score-only
  npx tsx src/cli/index.ts --forensics fichier.txt
`.trim();

// ── Lecture de l'entrée ───────────────────────────────────────────

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (process.stdin.isTTY) {
      reject(new Error("Aucune entrée stdin détectée."));
      return;
    }
    const chunks: Buffer[] = [];
    process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    process.stdin.on("error", reject);
  });
}

function readFile(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    console.error(`❌ Fichier introuvable : "${resolved}"`);
    process.exit(1);
  }
  return fs.readFileSync(resolved, "utf-8");
}

// ── Formatage texte ───────────────────────────────────────────────

function formatTextResult(analysis: Record<string, unknown>, humanized?: Record<string, unknown>): string {
  const lines: string[] = [];
  lines.push("═══ RÉSULTATS D'ANALYSE UNROBOT ═══\n");
  lines.push(`Score IA global     : ${analysis.score}/100`);
  lines.push(`Score d'humanisation: ${analysis.humanizationScore}/100`);
  lines.push(`Score SUCKS         : ${analysis.sucksScore}/100`);
  lines.push(`Motifs IA détectés  : ${analysis.patternCount}`);
  lines.push(`Classification      : ${analysis.classificationLabel}`);

  if (analysis.checklist && Array.isArray(analysis.checklist)) {
    lines.push("\n── Vérifications ──");
    for (const item of analysis.checklist) {
      const icon = item.passed ? "✅" : "❌";
      lines.push(`  ${icon} ${item.label}`);
    }
  }

  if (analysis.details && Array.isArray(analysis.details) && analysis.details.length > 0) {
    lines.push(`\n── Détails (${analysis.details.length} problème(s)) ──`);
    for (const d of analysis.details.slice(0, 10)) {
      lines.push(`  [${d.severity?.toUpperCase() ?? "?"}] ${d.issue}`);
      if (d.suggestions?.length) lines.push(`    💡 ${d.suggestions[0]}`);
    }
    if (analysis.details.length > 10) {
      lines.push(`  ... et ${analysis.details.length - 10} autre(s) problème(s).`);
    }
  }

  if (analysis.classification && analysis.humanizationDetection) {
    const hd = analysis.humanizationDetection as Record<string, unknown>;
    lines.push("\n── Détection d'humanisation ──");
    lines.push(`  Probabilité d'humanisation : ${hd.humanizationProbability}/100`);
    lines.push(`  Classification             : ${hd.classificationLabel}`);
  }

  if (analysis.forensics && Number((analysis.forensics as Record<string, unknown>).score) > 0) {
    const f = analysis.forensics as Record<string, unknown>;
    lines.push("\n── Analyse forensique ──");
    lines.push(`  Score forensique : ${f.score}/100`);
  }

  if (humanized) {
    lines.push("\n═══ HUMANISATION ═══");
    lines.push(`Texte avant (score)  : ${humanized.scoreBefore}/100`);
    lines.push(`Texte après (score)  : ${humanized.scoreAfter}/100`);
    lines.push(`Modifications         : ${humanized.modificationsCount}`);
    lines.push(`Passes effectuées     : ${humanized.passes}`);
    lines.push(`Mode                  : ${humanized.mode}`);
    lines.push(`Intensité             : ${humanized.intensity}`);
    const wordDelta = Number(humanized.wordDelta);
    lines.push(`Gauge tricolore       : ${humanized.humanScoreTriColor}`);
    lines.push(`Fidélité sémantique   : ${humanized.semanticFidelity}/100`);
    lines.push(`Entropie LZW          : ${humanized.zipPyEntropy}/100`);
    lines.push(`Variation de mots     : ${wordDelta > 0 ? `+${wordDelta}` : wordDelta}`);
    lines.push(`5-grammes cassés      : ${humanized.fiveGramBreakage}`);
    lines.push("\n── Texte humanisé ──");
    lines.push(String(humanized.humanizedText));
  }

  return lines.join("\n");
}

// ── Point d'entrée principal ──────────────────────────────────────

async function main() {
  const flags = parseArgs(process.argv);

  if (flags.help || (!flags.file && process.stdin.isTTY)) {
    console.log(HELP);
    process.exit(flags.help ? 0 : 1);
  }

  // Lecture du texte
  let text: string;
  try {
    text = flags.file ? readFile(flags.file) : await readStdin();
  } catch (err) {
    console.error(`❌ Erreur de lecture : ${(err as Error).message}`);
    process.exit(1);
  }

  if (!text.trim()) {
    console.error("❌ Le texte à analyser est vide.");
    process.exit(1);
  }

  // Chargement dynamique des modules (ES modules)
  const { analyzeText } = await import("../lib/textAnalysis.js");

  // Analyse
  const analysis = analyzeText(text);

  // --score-only : afficher uniquement le score
  if (flags.scoreOnly) {
    console.log(analysis.score);
    return;
  }

  // --humanize : exécuter l'humanisation
  let humanized: Record<string, unknown> | undefined;
  if (flags.humanize) {
    const { performHumanize } = await import("../lib/humanizer.js");
    const result = performHumanize(text, {
      intensity: "moderate",
      mode: "naturel",
    });
    humanized = result as unknown as Record<string, unknown>;
  }

  // Si --forensics n'est pas demandé, nettoyer les données forensiques
  const output: Record<string, unknown> = { ...analysis };
  if (!flags.forensics) {
    output.forensics = null;
    output.forensicsScore = 0;
  }

  // Sortie
  if (flags.format === "text") {
    console.log(formatTextResult(output, humanized));
  } else {
    const jsonOutput: Record<string, unknown> = { ...output };
    if (humanized) jsonOutput.humanization = humanized;
    console.log(JSON.stringify(jsonOutput, null, 2));
  }
}

export { formatTextResult, main, parseArgs };

/** Vrai seulement si ce fichier est le script lancé (pas importé par un test). */
function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return fileURLToPath(import.meta.url) === path.resolve(entry);
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  main().catch((err) => {
    console.error(`❌ Erreur fatale : ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  });
}