/**
 * Corpus N1 — chargement depuis un chemin externe.
 *
 * Historique : ce corpus n'a JAMAIS été commité dans le dépôt (aucun commit ne
 * touche `tests/datasets` ni `n1-snapshot-values.ts`, cf. enquête du 2026-11-28).
 * Les 5 suites qui en dépendent étaient donc simplement exclues de Vitest et du
 * typecheck. Ce module rétablit un contrat explicite :
 *
 * - si `N1_CORPUS_PATH` est défini, le corpus y est lu et validé ;
 * - sinon le corpus est vide et les suites se déclarent `skip` (jamais de
 *   données inventées, jamais de faux vert).
 *
 * Format accepté (fichier seul ou répertoire de `*.json`) :
 *   - `[{ id, text, label | source, category | domain }]`
 *   - ou `{ items: [...] }`
 *
 * Règles de chargement :
 * - les fichiers `*manifest.json` sont ignorés (métadonnées, pas de textes) ;
 * - un fichier dont les entrées n'ont pas toutes un champ `text` exploitable
 *   n'est pas un shard de corpus : il est ignoré avec un avertissement, plutôt
 *   que de faire échouer tout le chargement (cas d'un répertoire mixte) ;
 * - un `label` (ou `source`) hors `human` / `ai` fait échouer le chargement :
 *   mieux vaut un corpus refusé qu'un label silencieusement faux ;
 * - quand plusieurs shards sont chargés, les ids sont préfixés par le nom du
 *   shard (`S-006/human-12`) pour rester uniques — et donc utilisables comme
 *   clés de snapshot.
 *
 * Usage local :
 *   N1_CORPUS_PATH=/chemin/vers/n1 npm test
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

/** Labels binaires attendus par les suites scientifiques. */
export type N1Label = "human" | "ai";

/** Un texte labellisé du corpus N1. */
export interface N1Item {
  id: string;
  text: string;
  label: N1Label;
  category: string;
}

/** Chemin déclaré par l'environnement (vide si non défini). */
export const N1_CORPUS_PATH: string = process.env.N1_CORPUS_PATH?.trim() ?? "";

/** Raison affichée quand les suites N1 sont ignorées. */
export const N1_SKIP_REASON: string =
  "corpus N1 absent : définir N1_CORPUS_PATH (le corpus n'est pas versionné)";

function isLabel(value: unknown): value is N1Label {
  return value === "human" || value === "ai";
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function field(entry: unknown, key: string): unknown {
  if (entry === null || typeof entry !== "object") return undefined;
  return (entry as Record<string, unknown>)[key];
}

function extractItems(raw: unknown): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  if (raw !== null && typeof raw === "object" && "items" in raw) {
    const items = (raw as { items: unknown }).items;
    return Array.isArray(items) ? items : null;
  }
  return null;
}

/**
 * Lit un fichier comme shard de corpus.
 * Retourne `null` si le fichier n'a pas la forme d'un shard (aucune entrée avec
 * un champ `text`), afin que le chargeur puisse l'ignorer explicitement.
 */
function parseShard(file: string): N1Item[] | null {
  const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
  const entries = extractItems(raw);
  if (!entries || entries.length === 0) return null;

  const items: N1Item[] = [];
  for (const [index, entry] of entries.entries()) {
    const text = asString(field(entry, "text"));
    // Dès qu'une entrée n'a pas de texte, le fichier n'est pas un shard de corpus.
    if (!text) return null;

    const label = field(entry, "label") ?? field(entry, "source");
    if (!isLabel(label)) {
      throw new Error(
        `[N1] ${file} : item #${index} avec label ${JSON.stringify(label)} invalide — attendu "human" ou "ai".`,
      );
    }
    const id = asString(field(entry, "id")) ?? `#${index}`;
    const category =
      asString(field(entry, "category")) ?? asString(field(entry, "domain")) ?? "uncategorized";
    items.push({ id, text, label, category });
  }
  return items;
}

function corpusFiles(pathValue: string): string[] {
  if (!existsSync(pathValue)) {
    throw new Error(`[N1] N1_CORPUS_PATH introuvable : ${pathValue}`);
  }
  if (!statSync(pathValue).isDirectory()) return [pathValue];
  return readdirSync(pathValue)
    .filter((name) => name.toLowerCase().endsWith(".json"))
    .filter((name) => !name.toLowerCase().includes("manifest"))
    .sort()
    .map((name) => join(pathValue, name));
}

function loadCorpus(): N1Item[] {
  if (!N1_CORPUS_PATH) return [];

  const shards: { stem: string; items: N1Item[] }[] = [];
  for (const file of corpusFiles(N1_CORPUS_PATH)) {
    const items = parseShard(file);
    if (!items) {
      console.warn(`[N1] fichier ignoré (pas un shard de corpus) : ${file}`);
      continue;
    }
    shards.push({ stem: basename(file, extname(file)), items });
  }

  const namespaced = shards.length > 1;
  const items = shards.flatMap(({ stem, items: shardItems }) =>
    shardItems.map((item) => (namespaced ? { ...item, id: `${stem}/${item.id}` } : item)),
  );

  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) throw new Error(`[N1] identifiant dupliqué : ${item.id}`);
    seen.add(item.id);
  }
  return items;
}

/** Corpus N1 chargé au premier import (vide si `N1_CORPUS_PATH` est absent). */
export const CORPUS_N1_FULL: readonly N1Item[] = loadCorpus();

/** Vrai si un corpus exploitable a été chargé. */
export const hasN1Corpus: boolean = CORPUS_N1_FULL.length > 0;

if (!hasN1Corpus) {
  console.warn(`[N1] ${N1_SKIP_REASON} — suites N1 marquées skip.`);
}

/** Filtre par label binaire (human / ai). */
export function filterByLabel(corpus: readonly N1Item[], label: N1Label): N1Item[] {
  return corpus.filter((item) => item.label === label);
}

/** Filtre par catégorie (thème, domaine ou genre du texte). */
export function filterByCategory(corpus: readonly N1Item[], category: string): N1Item[] {
  return corpus.filter((item) => item.category === category);
}
