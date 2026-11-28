#!/usr/bin/env node
/**
 * Ratchet de typecheck TypeScript.
 *
 * Objectif : rendre la dette TypeScript mesurable et non régressive sans exiger
 * une migration "big bang". Le nombre d'erreurs est mémorisé par fichier dans un
 * baseline ; la CI échoue dès qu'un fichier dépasse son plafond ou qu'un nouveau
 * fichier apparaît en erreur.
 *
 * Utilisation :
 *   node scripts/typecheck-ratchet.mjs --project tsconfig.strict.json
 *   node scripts/typecheck-ratchet.mjs --project tsconfig.test.json
 *   node scripts/typecheck-ratchet.mjs --project tsconfig.strict.json --update
 *
 * `--update` réécrit le baseline avec l'état courant : à lancer après avoir
 * corrigé des erreurs (le plafond redescend) ou pour l'initialiser.
 *
 * Tant que le baseline n'existe pas, le script se contente de publier l'état de
 * la dette (code de sortie 0) : la CI reste verte le temps d'initialiser.
 * Une fois le baseline commité, toute régression fait échouer la CI.
 *
 * Baseline par défaut : <projet sans .json>-baseline.json, à la racine.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const project = option("--project", "tsconfig.strict.json");
const baselineName = option("--baseline", project.replace(/\.json$/, "") + "-baseline.json");
const baselinePath = path.resolve(ROOT, baselineName);
const update = flag("--update");

const tscBin = path.join(ROOT, "node_modules", "typescript", "bin", "tsc");
if (!existsSync(tscBin)) {
  console.error("✖ TypeScript introuvable : lancer `npm install --legacy-peer-deps` d'abord.");
  process.exit(2);
}

const run = spawnSync(process.execPath, [tscBin, "--noEmit", "-p", project, "--pretty", "false"], {
  cwd: ROOT,
  encoding: "utf8",
});

if (run.error) {
  console.error("✖ Impossible de lancer tsc :", run.error.message);
  process.exit(2);
}

const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;

/** Compte les erreurs par fichier (les erreurs de configuration n'ont pas de fichier). */
const errorsByFile = new Map();
const configErrors = [];
for (const rawLine of output.split("\n")) {
  const line = rawLine.trim();
  const match = /^(.+?)\(\d+,\d+\): error TS\d+:/.exec(line);
  if (match) {
    errorsByFile.set(match[1], (errorsByFile.get(match[1]) ?? 0) + 1);
  } else if (/error TS\d+:/.test(line)) {
    configErrors.push(line);
  }
}

const total = [...errorsByFile.values()].reduce((sum, count) => sum + count, 0);
const sorted = [...errorsByFile.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

const report = () => {
  console.log(`\n${project} — ${total} erreur(s) de type dans ${errorsByFile.size} fichier(s)`);
  for (const [file, count] of sorted) {
    console.log(`  ${String(count).padStart(4)}  ${file}`);
  }
  if (configErrors.length > 0) {
    console.log("\nErreurs de configuration :");
    for (const line of configErrors) console.log(`  ${line}`);
  }
  console.log("");
};

report();

if (configErrors.length > 0) {
  console.error("✖ Le projet TypeScript lui-même est invalide : ratchet arrêté.");
  process.exit(1);
}

if (update) {
  const baseline = {
    $comment:
      "Plafond d'erreurs TypeScript par fichier. Régénéré par `node scripts/typecheck-ratchet.mjs --update`. " +
      "Un fichier absent d'ici doit être exempt d'erreurs.",
    project,
    generatedAt: new Date().toISOString(),
    total,
    files: Object.fromEntries(sorted),
  };
  writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`, "utf8");
  console.log(`✔ Baseline écrite : ${baselineName} (${total} erreur(s) tolérée(s))`);
  if (total === 0) {
    console.log("  Aucune dette restante : conserver ce baseline (total 0) — toute nouvelle erreur fera échouer la CI.");
  }
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.warn(
    `⚠ Baseline absente (${baselineName}) : mode rapport uniquement, CI non bloquante.\n` +
      `  Initialiser avec : node scripts/typecheck-ratchet.mjs --project ${project} --update\n` +
      "  puis commiter le baseline : à partir de là, toute régression fera échouer la CI.",
  );
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
const ceilings = baseline.files ?? {};

const regressions = [];
for (const [file, count] of sorted) {
  const ceiling = ceilings[file] ?? 0;
  if (count > ceiling) regressions.push(`${file} : ${count} erreur(s) > plafond ${ceiling}`);
}

const migrated = Object.keys(ceilings).filter((file) => !errorsByFile.has(file));
if (migrated.length > 0) {
  console.log(`ℹ ${migrated.length} fichier(s) désormais propres — relancer avec --update pour baisser les plafonds :`);
  for (const file of migrated) console.log(`   ${file}`);
}

if (regressions.length > 0) {
  console.error(`✖ Dette TypeScript en hausse (${project}) :`);
  for (const line of regressions) console.error(`   ${line}`);
  console.error("  Corriger les erreurs, ou assumer la dette avec --update (à justifier en revue).");
  process.exit(1);
}

console.log(`✔ Ratchet respecté (${total} erreur(s), plafond global ${baseline.total ?? "?"}).`);
