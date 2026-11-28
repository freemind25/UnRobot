/**
 * Corpus Builder — CLI tool for converting, generating, validating, and
 * inspecting V3 corpus data conforming to the CorpusEntry schema.
 *
 * Modes:
 *   convert   — Legacy {text, label} → CorpusEntry[]
 *   generate  — Synthetic sample generation for testing
 *   validate  — Schema compliance check
 *   stats     — Per-corpus statistics
 */

import {
  writeFileSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  existsSync,
} from "fs";
import { join, basename } from "path";
import {
  type CorpusEntry,
  type CorpusManifest,
  CORPUS_DEFINITIONS,
  validateEntry,
  computeManifest,
  computeSHA256,
} from "../src/lib/observatory/corpusSchema";

// ---------------------------------------------------------------------------
// CLI arg parser
// ---------------------------------------------------------------------------

interface ParsedArgs {
  mode: string | null;
  flags: Record<string, string>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const mode = argv[0] ?? null;
  const flags: Record<string, string> = {};
  for (let i = 1; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = "true";
      }
    }
  }
  return { mode, flags };
}

// ---------------------------------------------------------------------------
// Language detection heuristic
// ---------------------------------------------------------------------------

const FRENCH_MARKERS = [
  " le ",
  " la ",
  " de ",
  " est ",
  " et ",
  " les ",
  " des ",
  " du ",
  " un ",
  " une ",
  " que ",
  " qui ",
  " pour ",
  " dans ",
  " pas ",
  " sur ",
  " avec ",
  " cette ",
  " tout ",
  " mais ",
  " sont ",
  " été ",
  " leur ",
  " plus ",
  " très ",
];

function detectLanguage(text: string): "fr" | "en" {
  const lower = text.toLowerCase();
  let frenchScore = 0;
  for (const marker of FRENCH_MARKERS) {
    const idx = lower.indexOf(marker);
    if (idx !== -1) {
      frenchScore++;
    }
  }
  // Simple threshold: if 3+ French markers found, assume French
  return frenchScore >= 3 ? "fr" : "en";
}

// ---------------------------------------------------------------------------
// Word / sentence counting
// ---------------------------------------------------------------------------

const WORD_RE = /\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/g;
const SENTENCE_RE = /[.!?]+(\s|$)/g;

function countWords(text: string): number {
  return (text.match(WORD_RE) || []).length;
}

function countSentences(text: string): number {
  return Math.max((text.match(SENTENCE_RE) || []).length, 1);
}

// ---------------------------------------------------------------------------
// Domain inference from filename
// ---------------------------------------------------------------------------

function inferDomainFromFilename(filename: string): CorpusEntry["domain"] {
  const lower = filename.toLowerCase();
  if (lower.includes("academic") || lower.includes("v2")) return "academic";
  if (lower.includes("journalist")) return "journalistic";
  if (lower.includes("technical") || lower.includes("v3")) return "technical";
  if (lower.includes("creative")) return "creative";
  if (lower.includes("conversation")) return "conversational";
  return "academic"; // default
}

// ---------------------------------------------------------------------------
// Mode 1: Convert
// ---------------------------------------------------------------------------

interface LegacyEntry {
  text: string;
  label: string;
  addedAt?: string;
}

function runConvert(flags: Record<string, string>): void {
  const inputDir = flags["input"];
  const outputDir = flags["output"];
  const corpusId = flags["corpus"];

  if (!inputDir || !outputDir || !corpusId) {
    console.error(
      "Usage: corpus-builder.ts convert --input <dir> --output <dir> --corpus <S-XXX>"
    );
    process.exit(1);
  }

  const definition = CORPUS_DEFINITIONS.find((d) => d.corpusId === corpusId);
  if (!definition) {
    console.error(
      `Unknown corpus ID: ${corpusId}. Available: ${CORPUS_DEFINITIONS.map((d) => d.corpusId).join(", ")}`
    );
    process.exit(1);
  }

  if (!existsSync(inputDir)) {
    console.error(`Input directory not found: ${inputDir}`);
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });

  // Read all legacy JSON files
  const files = readdirSync(inputDir).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    console.error(`No JSON files found in ${inputDir}`);
    process.exit(1);
  }

  const allEntries: CorpusEntry[] = [];
  let entryIndex = 0;

  for (const file of files) {
    const filePath = join(inputDir, file);
    const raw = readFileSync(filePath, "utf-8");
    let legacy: LegacyEntry[];

    try {
      legacy = JSON.parse(raw);
    } catch {
      console.warn(`  ⚠ Skipping invalid JSON: ${file}`);
      continue;
    }

    if (!Array.isArray(legacy)) {
      console.warn(`  ⚠ Skipping non-array file: ${file}`);
      continue;
    }

    const domain = inferDomainFromFilename(file);
    console.log(`  📄 ${file}: ${legacy.length} entries (domain: ${domain})`);

    for (const item of legacy) {
      if (!item.text || typeof item.text !== "string") continue;
      const lang = detectLanguage(item.text);

      // Skip non-French/non-English entries (e.g. Arabic)
      if (lang !== "fr" && lang !== "en") continue;

      const source: CorpusEntry["source"] =
        item.label === "ai" ? "ai" : "human";

      const wordCount = countWords(item.text);
      const sentenceCount = countSentences(item.text);

      const entry: CorpusEntry = {
        id: `${corpusId.toLowerCase()}-${lang}-${String(entryIndex).padStart(5, "0")}`,
        corpusId,
        source,
        domain,
        language: lang,
        text: item.text,
        metadata: {
          wordCount,
          sentenceCount,
          charCount: item.text.length,
          collectedAt: item.addedAt || new Date().toISOString(),
          collectedBy: `corpus-builder:convert:${basename(file)}`,
          qualityFlag: "estimated" as const,
        },
      };

      allEntries.push(entry);
      entryIndex++;
    }
  }

  console.log(`\n  ✅ Total converted entries: ${allEntries.length}`);

  // Write entries JSON
  const entriesPath = join(outputDir, `${corpusId}.json`);
  writeFileSync(entriesPath, JSON.stringify(allEntries, null, 2), "utf-8");
  console.log(`  💾 Entries written to: ${entriesPath}`);

  // Compute and write manifest
  const manifest = computeManifest(allEntries, definition);
  const manifestPath = join(outputDir, `${corpusId}-manifest.json`);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(`  💾 Manifest written to: ${manifestPath}`);
  console.log(`  📊 Manifest checksum: ${manifest.checksum.slice(0, 16)}…`);
}

// ---------------------------------------------------------------------------
// Mode 2: Generate synthetic samples
// ---------------------------------------------------------------------------

const AI_TOPICS_FR = [
  "l'intelligence artificielle dans l'éducation",
  "la transition énergétique en Europe",
  "les enjeux de la cybersécurité moderne",
  "l'impact du changement climatique sur la biodiversité",
  "la transformation numérique des entreprises",
  "les perspectives de la médecine personnalisée",
  "le rôle des algorithmes dans la société",
  "l'évolution du marché du travail face à l'automatisation",
  "les défis éthiques du clonage thérapeutique",
  "la décentralisation blockchain et la finance",
];

const AI_CONNECTORS = [
  "En outre, il est important de noter que",
  "Par conséquent, cette approche permet de",
  "Il convient de souligner que",
  "Dans cette perspective, il apparaît que",
  "De plus, les données montrent que",
  "En revanche, il faut considérer que",
  "Il est essentiel de comprendre que",
  "Par ailleurs, cette analyse révèle que",
  "Ainsi, il ressort clairement que",
  "Néanmoins, il convient de remarquer que",
];

const HUMAN_FILLERS = [
  "du coup",
  "en fait",
  "bon",
  "franchement",
  "en gros",
  "bref",
  "quoi",
  "genre",
  "du moins c'est ce que je pense",
  "après tout",
];

function generateAIText(): string {
  const topic = AI_TOPICS_FR[Math.floor(Math.random() * AI_TOPICS_FR.length)];
  const c1 = AI_CONNECTORS[Math.floor(Math.random() * AI_CONNECTORS.length)];
  const c2 = AI_CONNECTORS[Math.floor(Math.random() * AI_CONNECTORS.length)];
  const c3 = AI_CONNECTORS[Math.floor(Math.random() * AI_CONNECTORS.length)];

  // Pick a different connector for c2/c3 if they match c1
  const connectors = AI_CONNECTORS.filter((c) => c !== c1);
  const c2p = connectors[Math.floor(Math.random() * connectors.length)];
  const c3p = connectors.filter((c) => c !== c2p)[Math.floor(Math.random() * (connectors.length - 1))];

  const templates = [
    `L'analyse de ${topic} révèle des tendances significatives qui méritent une attention particulière. ${c1} les récentes avancées dans ce domaine ont permis d'établir un cadre méthodologique rigueur, facilitant ainsi la compréhension des mécanismes sous-jacents. ${c2p} les différentes études menées sur le sujet convergent vers des conclusions similaires, confirmant l'importance d'une approche multidimensionnelle. Il est également pertinent de mentionner que les implications pratiques de ces découvertes pourraient transformer considérablement les pratiques actuelles, tout en soulevant des questions éthiques fondamentales qui nécessitent un débat approfondi.`,

    `Dans le contexte actuel, ${topic} constitue un sujet de premier plan qui suscite un intérêt croissant au sein de la communauté scientifique. ${c1} les recherches récentes ont mis en évidence des corrélations inédites entre les différents facteurs impliqués. ${c2p} cette évolution s'inscrit dans une dynamique plus large de transformation sociétale, où les innovations technologiques jouent un rôle déterminant. ${c3p} il serait judicieux de poursuivre les investigations afin de mieux appréhender les ramifications de ce phénomène complexe et d'anticiper ses conséquences à long terme sur notre environnement.`,

    `L'étude approfondie de ${topic} permet de dégager plusieurs enseignements majeurs pour l'avenir. ${c1} les données recueillies au cours des dernières années illustrent une évolution marquante des paradigmes établis. ${c2p} cette tendance se vérifie à travers de multiples indicateurs, allant des statistiques empiriques aux observations qualitatives. En définitive, il apparaît que la compréhension fine de ces mécanismes est essentielle pour formuler des recommandations pertinentes et éclairées, susceptibles de guider les décideurs dans l'élaboration de politiques adaptées aux enjeux contemporains.`,

    `La question de ${topic} s'inscrit dans un cadre analytique qui nécessite une approche systématique et rigoureuse. ${c1} les différents angles d'analyse convergent vers une vision cohérente du phénomène étudié. ${c2p} les travaux pionniers dans ce domaine ont posé les fondations théoriques sur lesquelles s'appuient les recherches actuelles. ${c3p} il est impératif de poursuivre les efforts de recherche dans cette direction, car les retombées potentielles sont considérables tant sur le plan scientifique que sur le plan des applications pratiques.`,

    `${c1} l'examen attentif de ${topic} met en lumière des dynamiques complexes qui interagissent à plusieurs niveaux d'analyse. Les recherches menées jusqu'à présent ont permis d'identifier des régularités significatives, tout en révélant des zones d'incertitude qui appellent à une investigation plus poussée. ${c2p} l'intégration de ces résultats dans un cadre théorique unifié représente un défi intellectuel majeur, dont la résolution pourrait avoir des répercussions profondes sur notre compréhension globale du sujet. En somme, ${topic} demeure un champ de recherche particulièrement fécond et prometteur.`,

    `Considérons l'impact de ${topic} sous l'angle de ses multiples dimensions. ${c1} les analyses comparatives menées dans différents contextes géographiques et culturels soulignent la universalité des principes fondamentaux qui régissent ce domaine. ${c2p} les perspectives d'évolution sont encourageantes, mais elles exigent une vigilance constante face aux risques potentiels identifiés par les experts. ${c3p} la collaboration interdisciplinaire apparaît comme un levier essentiel pour progresser dans la compréhension de ces enjeux et pour développer des solutions innovantes et durables.`,
  ];

  return templates[Math.floor(Math.random() * templates.length)];
}

function generateHumanText(): string {
  const topic = AI_TOPICS_FR[Math.floor(Math.random() * AI_TOPICS_FR.length)];
  const f1 = HUMAN_FILLERS[Math.floor(Math.random() * HUMAN_FILLERS.length)];
  const f2 = HUMAN_FILLERS[Math.floor(Math.random() * HUMAN_FILLERS.length)];

  const templates = [
    `Alors ${topic}, c'est un sujet qui me touche assez. ${f1}, j'ai commencé à m'y intéresser il y a quelques mois quand j'ai vu un reportage. Ce qui m'a frappé c'est la complexité du truc, on croit que c'est simple mais en fait y a plein de couches. ${f2}, je pense qu'on sous-estime l'impact que ça peut avoir sur notre quotidien. Les gens en parlent beaucoup mais je suis pas sûr qu'ils comprennent vraiment la portée. Moi ce que j'en dis, c'est qu'il faut rester curieux et pas se contenter des explications simplistes qu'on voit partout.`,

    `J'ai bossé un peu sur ${topic} récemment et honnêtement c'est pas évident de s'y retrouver. Y a tellement d'infos contradictoires que tu sais plus quoi penser. ${f1}, ce que j'ai retenu c'est qu'il y a clairement un avant et un après. Les anciennes méthodes marchent plus vraiment et c'est un peu stressant pour ceux qui ont été formés autrement. Mais bon, c'est comme tout, faut s'adapter. ${f2}, si on veut pas se faire dépasser, y a pas le choix, il faut se former et accepter que les choses changent vite. Toute façon c'est pas nouveau comme problème.`,

    `${topic} ? Ah ouais, c'est le genre de truc dont tout le monde parle mais personne ne comprend vraiment. Enfin si, certains comprennent, mais le reste d'entre nous on fait semblant. Moi la première fois que j'ai entendu parler de ça, j'ai pas accroché du tout. ${f1}, avec le temps j'ai commencé à piger l'intérêt. C'est un peu comme quand tu apprends une nouvelle langue, au début ça te paraît incompréhensible et puis d'un coup ça clique. ${f2} je trouve que c'est fascinant mais aussi un peu angoissant quand tu realizes les implications.`,

    `Je vais être honnête, ${topic} c'est pas mon domaine de prédilection. Mais j'ai dû m'y plonger pour le boulot et j'ai appris des trucs intéressants. ${f1} ce qui m'étonne le plus c'est la vitesse à laquelle ça évolue. Tu lis un article en janvier et en mars y a déjà des trucs obsolètes. C'est un peu fatigant à la longue. ${f2}, je pense que le plus important c'est de garder un esprit critique et de pas se laisser porter par le hype. Parce que ${f1}, y a du bon dans tout ça mais aussi pas mal de bullshit autour.`,

    `Sur ${topic} j'ai une opinion assez nuancée. D'un côté ouais, les avancées c'est super, c'est passionnant. De l'autre, ${f1}, j'ai l'impression qu'on va trop vite sans prendre le temps de réfléchir aux conséquences. J'ai discuté avec un collègue qui bossait là-dessus et il m'a dit la même chose. On est tous un peu dépassés par la vitesse des changements. ${f2}, je suis pas contre le progrès hein, juste je pense qu'il faut un cadre. Sinon on va droit dans le mur. Mais c'est facile à dire depuis mon canapé, je sais bien.`,

    `Pour revenir à ${topic}, ce qui m'a vraiment marqué c'est un témoignage que j'ai lu la semaine dernière. ${f1}, le gars expliquait comment ça avait changé sa façon de travailler au quotidien. C'est con mais ça m'a fait realized que c'est pas juste de la théorie, c'est du concret. ${f2}, depuis je regarde le sujet différemment. Je suis pas devenu un expert loin de là, mais au moins j'essaie de comprendre au lieu de juste scroller et passer à autre chose. C'est déjà ça.`,
  ];

  return templates[Math.floor(Math.random() * templates.length)];
}

function runGenerate(flags: Record<string, string>): void {
  const corpusId = flags["corpus"];
  const count = parseInt(flags["count"] || "10", 10);
  const type = flags["type"] || "mixed";
  const outputDir = flags["output"] || "datasets/v3";

  if (!corpusId) {
    console.error("Usage: corpus-builder.ts generate --corpus <S-XXX> --count <n> --type <ai|human|mixed>");
    process.exit(1);
  }

  const definition = CORPUS_DEFINITIONS.find((d) => d.corpusId === corpusId);
  if (!definition) {
    console.error(
      `Unknown corpus ID: ${corpusId}. Available: ${CORPUS_DEFINITIONS.map((d) => d.corpusId).join(", ")}`
    );
    process.exit(1);
  }

  if (type !== "ai" && type !== "human" && type !== "mixed") {
    console.error('Type must be "ai", "human", or "mixed"');
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });

  const entries: CorpusEntry[] = [];
  const now = new Date().toISOString();
  let aiCount = 0;
  let humanCount = 0;

  // Determine how many AI vs human
  const aiTotal = type === "ai" ? count : type === "human" ? 0 : Math.ceil(count / 2);
  const humanTotal = count - aiTotal;

  // Generate AI entries
  for (let i = 0; i < aiTotal; i++) {
    const text = generateAIText();
    const wordCount = countWords(text);
    const sentenceCount = countSentences(text);
    entries.push({
      id: `${corpusId.toLowerCase()}-synth-ai-${String(aiCount).padStart(4, "0")}`,
      corpusId,
      source: "ai",
      domain: "academic",
      language: "fr",
      text,
      metadata: {
        wordCount,
        sentenceCount,
        charCount: text.length,
        collectedAt: now,
        collectedBy: "corpus-builder:generate",
        qualityFlag: "synthetic",
      },
    });
    aiCount++;
  }

  // Generate human entries
  for (let i = 0; i < humanTotal; i++) {
    const text = generateHumanText();
    const wordCount = countWords(text);
    const sentenceCount = countSentences(text);
    entries.push({
      id: `${corpusId.toLowerCase()}-synth-human-${String(humanCount).padStart(4, "0")}`,
      corpusId,
      source: "human",
      domain: "conversational",
      language: "fr",
      text,
      metadata: {
        wordCount,
        sentenceCount,
        charCount: text.length,
        collectedAt: now,
        collectedBy: "corpus-builder:generate",
        qualityFlag: "synthetic",
      },
    });
    humanCount++;
  }

  // Sort by id for deterministic output
  entries.sort((a, b) => a.id.localeCompare(b.id));

  console.log(`  🤖 AI samples generated: ${aiCount}`);
  console.log(`  👤 Human samples generated: ${humanCount}`);

  // Write entries
  const entriesPath = join(outputDir, `${corpusId}.json`);
  writeFileSync(entriesPath, JSON.stringify(entries, null, 2), "utf-8");
  console.log(`  💾 Entries written to: ${entriesPath}`);

  // Compute and write manifest
  const manifest = computeManifest(entries, definition);
  const manifestPath = join(outputDir, `${corpusId}-manifest.json`);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(`  💾 Manifest written to: ${manifestPath}`);
  console.log(`  📊 Manifest checksum: ${manifest.checksum.slice(0, 16)}…`);
}

// ---------------------------------------------------------------------------
// Mode 3: Validate
// ---------------------------------------------------------------------------

function runValidate(flags: Record<string, string>): void {
  const inputDir = flags["input"];
  if (!inputDir) {
    console.error("Usage: corpus-builder.ts validate --input <dir>");
    process.exit(1);
  }

  if (!existsSync(inputDir)) {
    console.error(`Directory not found: ${inputDir}`);
    process.exit(1);
  }

  const files = readdirSync(inputDir).filter(
    (f) => f.endsWith(".json") && !f.includes("manifest")
  );

  if (files.length === 0) {
    console.log("  ⚠ No corpus entry files found.");
    return;
  }

  let totalEntries = 0;
  let validEntries = 0;
  let invalidEntries = 0;
  const allErrors: Array<{ file: string; index: number; errors: string[] }> = [];

  for (const file of files) {
    const filePath = join(inputDir, file);
    const raw = readFileSync(filePath, "utf-8");
    let entries: unknown[];

    try {
      entries = JSON.parse(raw);
    } catch {
      console.error(`  ❌ Invalid JSON in ${file}`);
      continue;
    }

    if (!Array.isArray(entries)) {
      console.error(`  ❌ ${file} does not contain an array`);
      continue;
    }

    console.log(`  📄 ${file}: ${entries.length} entries`);

    for (let i = 0; i < entries.length; i++) {
      totalEntries++;
      const errors = validateEntry(entries[i]);
      if (errors.length === 0) {
        validEntries++;
      } else {
        invalidEntries++;
        allErrors.push({ file, index: i, errors });
      }
    }
  }

  console.log("\n  ── Validation Summary ──");
  console.log(`  Total entries:    ${totalEntries}`);
  console.log(`  Valid entries:    ${validEntries} ✅`);
  console.log(`  Invalid entries:  ${invalidEntries} ❌`);

  if (allErrors.length > 0) {
    console.log(`\n  ── Errors (${allErrors.length} entries with issues) ──`);
    // Show first 10 errors
    for (const err of allErrors.slice(0, 10)) {
      console.log(`  ❌ ${err.file}[${err.index}]: ${err.errors.join("; ")}`);
    }
    if (allErrors.length > 10) {
      console.log(`  … and ${allErrors.length - 10} more`);
    }
  }

  if (invalidEntries === 0) {
    console.log("\n  🎉 All entries pass validation!");
  }
}

// ---------------------------------------------------------------------------
// Mode 4: Stats
// ---------------------------------------------------------------------------

function runStats(flags: Record<string, string>): void {
  const inputDir = flags["input"];
  if (!inputDir) {
    console.error("Usage: corpus-builder.ts stats --input <dir>");
    process.exit(1);
  }

  if (!existsSync(inputDir)) {
    console.error(`Directory not found: ${inputDir}`);
    process.exit(1);
  }

  const files = readdirSync(inputDir).filter(
    (f) => f.endsWith(".json") && !f.includes("manifest")
  );

  if (files.length === 0) {
    console.log("  ⚠ No corpus entry files found.");
    return;
  }

  for (const file of files) {
    const filePath = join(inputDir, file);
    const raw = readFileSync(filePath, "utf-8");
    let entries: CorpusEntry[];

    try {
      entries = JSON.parse(raw);
    } catch {
      console.error(`  ❌ Invalid JSON in ${file}`);
      continue;
    }

    if (!Array.isArray(entries)) {
      console.error(`  ❌ ${file} does not contain an array`);
      continue;
    }

    const corpusId = entries[0]?.corpusId ?? "unknown";
    console.log(`\n  ── ${file} (corpus: ${corpusId}) ──`);
    console.log(`  Total entries: ${entries.length}`);

    // Count by source
    const bySource: Record<string, number> = {};
    const byLanguage: Record<string, number> = {};
    const byDomain: Record<string, number> = {};
    const byQualityFlag: Record<string, number> = {};
    let totalWords = 0;
    let minWords = Infinity;
    let maxWords = 0;
    let totalSentences = 0;

    for (const e of entries) {
      bySource[e.source] = (bySource[e.source] ?? 0) + 1;
      byLanguage[e.language] = (byLanguage[e.language] ?? 0) + 1;
      byDomain[e.domain] = (byDomain[e.domain] ?? 0) + 1;
      byQualityFlag[e.metadata.qualityFlag] =
        (byQualityFlag[e.metadata.qualityFlag] ?? 0) + 1;

      const wc = e.metadata.wordCount;
      totalWords += wc;
      if (wc < minWords) minWords = wc;
      if (wc > maxWords) maxWords = wc;
      totalSentences += e.metadata.sentenceCount;
    }

    const avgWords = entries.length > 0 ? Math.round((totalWords / entries.length) * 100) / 100 : 0;
    const avgSentences = entries.length > 0 ? Math.round((totalSentences / entries.length) * 100) / 100 : 0;

    console.log(`  Source distribution:`);
    for (const [k, v] of Object.entries(bySource).sort((a, b) => b[1] - a[1])) {
      console.log(`    ${k}: ${v}`);
    }

    console.log(`  Language distribution:`);
    for (const [k, v] of Object.entries(byLanguage).sort((a, b) => b[1] - a[1])) {
      console.log(`    ${k}: ${v}`);
    }

    console.log(`  Domain distribution:`);
    for (const [k, v] of Object.entries(byDomain).sort((a, b) => b[1] - a[1])) {
      console.log(`    ${k}: ${v}`);
    }

    console.log(`  Quality flags:`);
    for (const [k, v] of Object.entries(byQualityFlag).sort((a, b) => b[1] - a[1])) {
      console.log(`    ${k}: ${v}`);
    }

    console.log(`  Word stats: avg=${avgWords}, min=${minWords === Infinity ? 0 : minWords}, max=${maxWords}`);
    console.log(`  Sentence stats: avg=${avgSentences}`);
  }

  // Also show manifests if available
  const manifestFiles = readdirSync(inputDir).filter((f) =>
    f.includes("manifest") && f.endsWith(".json")
  );

  if (manifestFiles.length > 0) {
    console.log(`\n  ── Manifests ──`);
    for (const file of manifestFiles) {
      const filePath = join(inputDir, file);
      const raw = readFileSync(filePath, "utf-8");
      try {
        const manifest = JSON.parse(raw) as CorpusManifest;
        console.log(`  📋 ${file}:`);
        console.log(`     Name: ${manifest.name}`);
        console.log(`     Version: ${manifest.version}`);
        console.log(`     Entries: ${manifest.currentSize} / ${manifest.targetSize} target`);
        console.log(`     Languages: ${manifest.language.join(", ")}`);
        console.log(`     Checksum: ${manifest.checksum.slice(0, 16)}…`);
        console.log(`     Source dist: ${JSON.stringify(manifest.stats.sourceDistribution)}`);
        console.log(`     Domain dist: ${JSON.stringify(manifest.stats.domainDistribution)}`);
      } catch {
        console.log(`  ❌ Could not parse ${file}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const { mode, flags } = parseArgs(process.argv.slice(2));

  console.log("\n🔍 UnRobot Corpus Builder\n");

  switch (mode) {
    case "convert":
      runConvert(flags);
      break;
    case "generate":
      runGenerate(flags);
      break;
    case "validate":
      runValidate(flags);
      break;
    case "stats":
      runStats(flags);
      break;
    default:
      console.log("Usage: corpus-builder.ts <mode> [options]");
      console.log("");
      console.log("Modes:");
      console.log("  convert   — Convert legacy datasets to CorpusEntry format");
      console.log("  generate  — Generate synthetic samples for testing");
      console.log("  validate  — Validate corpus entries against schema");
      console.log("  stats     — Show per-corpus statistics");
      console.log("");
      console.log("Examples:");
      console.log("  npx tsx scripts/corpus-builder.ts convert --input public/datasets --output datasets/v3 --corpus S-001");
      console.log("  npx tsx scripts/corpus-builder.ts generate --corpus S-004 --count 50 --type mixed");
      console.log("  npx tsx scripts/corpus-builder.ts validate --input datasets/v3");
      console.log("  npx tsx scripts/corpus-builder.ts stats --input datasets/v3");
      process.exit(1);
  }

  console.log("\n✅ Done.\n");
}

main();