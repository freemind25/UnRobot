#!/usr/bin/env node
/**
 * Garde-fou dependances de production.
 *
 * `npm audit --omit=dev` ne regarde que les dependances livrees dans l'app.
 * Ce script fait echouer la CI des qu'un avis de securite apparait, sauf s'il
 * figure dans ACCEPTED ci-dessous avec une justification.
 *
 * Deux regles, pour que la liste reste honnete :
 *   - un avis absent de ACCEPTED fait echouer le script ;
 *   - une entree de ACCEPTED qui ne correspond plus a aucun avis fait aussi
 *     echouer le script : apres un correctif, il faut retirer la ligne au lieu
 *     de la laisser traîner indéfiniment.
 *
 * Pour lever un avis accepte : corriger la dependance, puis relancer ce script
 * et supprimer l'entree devenue inutile.
 *
 * Utilisation : node scripts/check-audit.mjs
 */
import { spawnSync } from "node:child_process";

/**
 * Avis connus et acceptes, par paquet. La valeur est la justification affichee
 * en CI et la raison pour laquelle l'avis n'est pas corrige ici.
 */
const ACCEPTED = {
  zod: "correctif zod 4.6.7 = changement majeur (migration a planifier separement)",
  "react-router":
    "aucun correctif dans la branche 6.x ; corrige seulement par react-router-dom 7.18.7 (changement majeur)",
  "react-router-dom":
    "aucun correctif dans la branche 6.x ; corrige seulement par react-router-dom 7.18.7 (changement majeur)",
};

const audit = spawnSync("npm", ["audit", "--omit=dev", "--json"], {
  encoding: "utf8",
  shell: process.platform === "win32",
});

// `npm audit` sort en code 1 des qu'un avis existe : le code de sortie n'est
// donc pas l'information utile, c'est le JSON qu'il faut lire.
let report;
try {
  report = JSON.parse(audit.stdout);
} catch {
  console.error("✖ audit production : sortie JSON illisible");
  console.error(audit.stdout || audit.stderr || "(aucune sortie)");
  process.exit(1);
}

if (report.error) {
  console.error(`✖ audit production : erreur npm (${report.error.code ?? "inconnue"})`);
  console.error(report.error.summary ?? report.error.detail ?? "");
  process.exit(1);
}

const found = Object.entries(report.vulnerabilities ?? {});
const unexpected = found.filter(([name]) => !(name in ACCEPTED));
const stale = Object.keys(ACCEPTED).filter(
  (name) => !found.some(([foundName]) => foundName === name),
);

if (unexpected.length > 0) {
  console.error(`✖ audit production : ${unexpected.length} avis non accepte(s)`);
  for (const [name, vuln] of unexpected) {
    const titles = (vuln.via ?? [])
      .map((via) => (typeof via === "string" ? via : via.title))
      .filter(Boolean);
    console.error(`   - ${name} (${vuln.severity}) : ${titles.join(" ; ") || "sans titre"}`);
    if (vuln.fixAvailable) {
      console.error(`     correctif : ${JSON.stringify(vuln.fixAvailable)}`);
    }
  }
  console.error(
    "   Corriger la dependance, ou documenter l'avis dans ACCEPTED (scripts/check-audit.mjs).",
  );
  process.exit(1);
}

if (stale.length > 0) {
  console.error(`✖ audit production : ${stale.length} entree(s) ACCEPTED perimee(s)`);
  for (const name of stale) {
    console.error(`   - ${name} n'a plus d'avis : retirer sa ligne de ACCEPTED`);
  }
  process.exit(1);
}

console.log(
  `✔ audit production : ${found.length} avis, tous acceptes et documentes${
    found.length > 0 ? " (" + found.map(([name]) => name).join(", ") + ")" : ""
  }`,
);
