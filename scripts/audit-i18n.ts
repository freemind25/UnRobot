/**
 * UR-007: i18n Audit Script
 *
 * Parses fr.ts and en.ts to extract all defined keys (dot-notation),
 * scans all .ts/.tsx files under src/ for i18n key usage,
 * and reports: used keys, unused keys, missing keys, and cross-language mismatches.
 *
 * Usage: npx tsx scripts/audit-i18n.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";

// ── Helpers ──────────────────────────────────────────────────────

/** Recursively extract all dot-notation keys from a nested object. */
function flattenKeys(obj: unknown, prefix = ""): string[] {
  const keys: string[] = [];
  if (obj == null || typeof obj !== "object") return keys;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") {
      keys.push(fullKey);
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, fullKey));
    }
  }
  return keys;
}

/** Recursively walk a directory and return all matching files. */
function walkDir(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") continue;
        results.push(...walkDir(full, exts));
      } else if (exts.some((ext) => entry.name.endsWith(ext))) {
        results.push(full);
      }
    }
  } catch {
    // ignore permission errors etc.
  }
  return results;
}

/**
 * Extract all double-quoted and single-quoted string literals from source code.
 * Handles escaped quotes inside strings. Does NOT extract template literals with expressions.
 */
function extractStringLiterals(code: string): string[] {
  const literals: string[] = [];

  // Match double-quoted strings (handle escaped quotes)
  const dqRegex = /"(?:[^"\\]|\\.)*"/g;
  let m: RegExpExecArray | null;
  while ((m = dqRegex.exec(code)) !== null) {
    // Unescape and strip quotes
    literals.push(m[0].slice(1, -1).replace(/\\(["'\\])/g, "$1"));
  }

  // Match single-quoted strings (handle escaped quotes)
  const sqRegex = /'(?:[^'\\]|\\.)*'/g;
  while ((m = sqRegex.exec(code)) !== null) {
    literals.push(m[0].slice(1, -1).replace(/\\(["'\\])/g, "$1"));
  }

  // Match backtick strings (only those WITHOUT expressions, i.e. plain strings)
  const btRegex = /`([^`${]*)`/g;
  while ((m = btRegex.exec(code)) !== null) {
    if (m[1].length > 0) literals.push(m[1]);
  }

  return literals;
}

// ── Parse i18n files ────────────────────────────────────────────

const projectRoot = path.resolve(import.meta.dirname, "..");

const { fr } = await import("../src/i18n/fr.ts");
const { en } = await import("../src/i18n/en.ts");

const frKeys = new Set(flattenKeys(fr));
const enKeys = new Set(flattenKeys(en));
const allDefined = new Set([...frKeys, ...enKeys]);

// ── Scan source files for i18n key usage ────────────────────────

const srcDir = path.join(projectRoot, "src");
const sourceFiles = walkDir(srcDir, [".ts", ".tsx"]);

// Strategy:
// 1. Find all files that import useTranslation → these use the t() function
// 2. In those files, extract ALL string literals and check if any match known i18n keys
// 3. This catches direct t("key") calls, ternary t(cond ? "k1" : "k2"), and indirect t(variable) where the variable was assigned from a key literal

const usedKeys = new Set<string>();
const dynamicKeyPatterns: string[] = [];
// Track string literals that look like i18n keys but aren't defined (potential bugs)
const suspectKeys = new Set<string>();
// Pattern: dotted identifier that looks like a translation key
const I18N_KEY_PATTERN = /^[a-z][a-zA-Z]*\.[a-z][a-zA-Z]*(\.[a-z][a-zA-Z]*)*$/;

for (const file of sourceFiles) {
  const content = fs.readFileSync(file, "utf-8");

  // Only scan files that use the translation system
  const usesTranslation = /useTranslation/.test(content);
  const isI18nFile = file.includes("/i18n/");
  if (!usesTranslation || isI18nFile) continue;

  const literals = extractStringLiterals(content);

  for (const lit of literals) {
    // Skip very short strings, CSS class names, HTML tags, URLs, etc.
    if (lit.length < 5) continue;
    if (allDefined.has(lit)) {
      usedKeys.add(lit);
    } else if (I18N_KEY_PATTERN.test(lit)) {
      // Looks like an i18n key but not defined — potential missing key
      suspectKeys.add(lit);
    }
    // Also check for template literal patterns like `prefix.${expr}`
    if (lit.includes("${") && !lit.includes("}")) {
      // partial template literal fragment — skip
    } else if (lit.includes("${")) {
      dynamicKeyPatterns.push(lit);
    }
  }
}

// ── Handle known dynamic keys from Labs.tsx ──────────────────────
// Labs.tsx: t(`labs.${CLASS_LABELS_KEYS[exp.beforeClass] ?? exp.beforeClass}`)
// CLASS_LABELS_KEYS: human → classHuman, ai → classAi, indeterminate → classIndeterminate, insufficient → classInsufficient
const dynamicKeysToTrack = [
  "labs.classHuman",
  "labs.classAi",
  "labs.classIndeterminate",
  "labs.classInsufficient",
];
for (const dk of dynamicKeysToTrack) {
  usedKeys.add(dk);
}

// ── Compute differences ──────────────────────────────────────────

const unusedInFr = [...frKeys].filter((k) => !usedKeys.has(k)).sort();
const unusedInEn = [...enKeys].filter((k) => !usedKeys.has(k)).sort();
const unusedBoth = [...frKeys].filter((k) => !usedKeys.has(k) && enKeys.has(k)).sort();

const missingFr = [...suspectKeys].filter((k) => !frKeys.has(k)).sort();
const missingEn = [...suspectKeys].filter((k) => !enKeys.has(k)).sort();

const onlyInFr = [...frKeys].filter((k) => !enKeys.has(k)).sort();
const onlyInEn = [...enKeys].filter((k) => !frKeys.has(k)).sort();

// ── Report ───────────────────────────────────────────────────────

function section(title: string) {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  ${title}`);
  console.log(`${"═".repeat(60)}`);
}

function list(items: string[], prefix = "  • ") {
  if (items.length === 0) {
    console.log("  (none)");
    return;
  }
  for (const item of items) {
    console.log(`${prefix}${item}`);
  }
}

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║           UR-007 — i18n Audit Report                        ║");
console.log("╚══════════════════════════════════════════════════════════════╝");

section("SUMMARY");
console.log(`  Total keys defined in FR : ${frKeys.size}`);
console.log(`  Total keys defined in EN : ${enKeys.size}`);
console.log(`  Total unique keys (FR ∪ EN) : ${allDefined.size}`);
console.log(`  Keys used in code          : ${usedKeys.size}`);
console.log(`  Dynamic key patterns       : ${dynamicKeyPatterns.length}`);
if (dynamicKeyPatterns.length > 0) {
  for (const p of dynamicKeyPatterns) {
    console.log(`    ↳ ${p}`);
  }
}

section("UNUSED KEYS — FR (defined in fr.ts, never referenced in code)");
console.log(`  Count: ${unusedInFr.length}`);
list(unusedInFr);

section("UNUSED KEYS — EN (defined in en.ts, never referenced in code)");
console.log(`  Count: ${unusedInEn.length}`);
list(unusedInEn);

section("UNUSED KEYS — SHARED (present in both FR & EN, never used in code)");
console.log(`  Count: ${unusedBoth.length}`);
list(unusedBoth);
if (unusedBoth.length > 0) {
  console.log(`\n  ⚠️  These ${unusedBoth.length} keys are safe candidates for removal from both files.`);
}

section("SUSPECT KEYS (look like i18n keys in code but NOT defined in either file)");
console.log(`  Count: ${suspectKeys.size}`);
list([...suspectKeys].sort());

section("MISSING KEYS — FR (suspect keys missing from fr.ts)");
console.log(`  Count: ${missingFr.length}`);
list(missingFr);

section("MISSING KEYS — EN (suspect keys missing from en.ts)");
console.log(`  Count: ${missingEn.length}`);
list(missingEn);

section("LANGUAGE MISMATCH — Only in FR (not in EN)");
console.log(`  Count: ${onlyInFr.length}`);
list(onlyInFr);

section("LANGUAGE MISMATCH — Only in EN (not in FR)");
console.log(`  Count: ${onlyInEn.length}`);
list(onlyInEn);

console.log("\n" + "═".repeat(60));
console.log("  Audit complete.");
console.log("═".repeat(60) + "\n");

// ── Exit code: 1 if any missing keys (real bug), 0 otherwise ─────
if (missingFr.length > 0 || missingEn.length > 0) {
  process.exit(1);
}