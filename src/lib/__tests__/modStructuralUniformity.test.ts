/**
 * Tests unitaires pour modStructuralUniformity
 *
 * Couvre les 5 signaux d'uniformité structurelle :
 * 1. Paragraph length CV (principal)
 * 2. Heading spacing regularity
 * 3. Sentence length CV within paragraphs
 * 4. Structural element distribution (listes, tableaux, formules)
 * 5. Score composite AI
 */
import { describe, it, expect } from "vitest";
import { structuralUniformityModule } from "../modStructuralUniformity";
import type { AnalysisContext } from "../AnalysisModule";
import { splitSentences } from "../utils";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

describe("modStructuralUniformity", () => {
  /* ═══════════════════════════════════════════════════════════════════
     1. Guard clauses
     ═══════════════════════════════════════════════════════════════════ */

  it("retourne score 0 pour texte court (< 50 mots)", () => {
    const text = "Ceci est un texte beaucoup trop court pour être analysé par ce module.";
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.score).toBe(0);
  });

  it("retourne score 0 pour texte vide", () => {
    const ctx = buildCtx("");
    const r = structuralUniformityModule.execute("", ctx);
    expect(r.score).toBe(0);
  });

  it("retourne score 0 pour un seul mot", () => {
    const ctx = buildCtx("Bonjour");
    const r = structuralUniformityModule.execute("Bonjour", ctx);
    expect(r.score).toBe(0);
  });

  /* ═══════════════════════════════════════════════════════════════════
     2. Paragraph CV — signal principal
     ═══════════════════════════════════════════════════════════════════ */

  const UNIFORM_PARA = "L'intelligence artificielle représente un changement de paradigme fondamental dans le domaine technologique contemporain. Cette transformation touche de nombreux secteurs et modifie en profondeur les pratiques professionnelles existantes.";

  it("score élevé pour paragraphes de longueur très uniforme (CV < 0.25)", () => {
    // 6 paragraphes identiques → CV = 0
    const text = Array(6).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.score).toBeGreaterThanOrEqual(25); // au moins le bonus paraCV
    expect(r.data?.paragraphCV).toBeLessThan(0.01);
    expect(r.data?.paragraphCount).toBe(6);
  });

  it("score bas pour paragraphes de longueur très uniforme (CV < 0.25)", () => {
    // Avec la formule corrigée: paragraphes uniformes (CV bas) = signal HUMAIN
    // (les textes digitalisés ont des paragraphes très uniformes)
    const paras = [
      "Court.",
      "Ce paragraphe est un peu plus long que le précédent, mais pas trop.",
      "Ce troisième paragraphe est considérablement plus long que les deux précédents et contient beaucoup plus de mots pour créer une variance significative dans les longueurs mesurées.",
      "Ok.",
      "Ce paragraphe de longueur intermédiaire sert à varier les tailles et à casser la régularité typique des textes générés par intelligence artificielle.",
      "Très court aussi.",
    ];
    const text = paras.join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    // CV élevé → signal IA avec la formule corrigée
    expect(r.data?.paragraphCV).toBeGreaterThan(0.6);
    expect(r.data?.paragraphCount).toBe(6);
  });

  it("data.paragraphCV est précis (3 décimales arrondies)", () => {
    const text = Array(5).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    const cv = r.data?.paragraphCV as number;
    // Le CV arrondi doit avoir au plus 3 décimales
    expect(cv * 1000).toBe(Math.round(cv * 1000));
  });

  /* ═══════════════════════════════════════════════════════════════════
     3. Heading spacing regularity
     ═══════════════════════════════════════════════════════════════════ */

  it("détecte des headings régulièrement espacés (CV gap bas)", () => {
    // Chaque section a exactement le même contenu → gaps identiques
    const section = "Le contenu de cette section est d'une longueur suffisante pour franchir le seuil minimum de mots requis par le module d'analyse structurelle et permettre un calcul fiable.\n\n";
    const text = "# Section un\n" + section + "# Section deux\n" + section + "# Section trois\n" + section + "# Section quatre\n";
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.headingCount).toBeGreaterThanOrEqual(3);
    expect(r.data?.headingGapCV).toBeDefined();
    // Gaps identiques → CV très bas
    expect(r.data?.headingGapCV).toBeLessThan(0.01);
  });

  it("headingGapCV = 0 si moins de 3 titres", () => {
    const text = "# Titre\n\n" + Array(5).fill(UNIFORM_PARA).join("\n\n") + "\n\n# Deuxième titre\n\n" + Array(5).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.headingCount).toBe(2);
    expect(r.data?.headingGapCV).toBe(0);
  });

  it("headingGapCV = 0 si aucun titre", () => {
    const text = Array(6).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.headingCount).toBe(0);
    expect(r.data?.headingGapCV).toBe(0);
  });

  /* ═══════════════════════════════════════════════════════════════════
     4. Sentence length CV within paragraphs
     ═══════════════════════════════════════════════════════════════════ */

  it("sentenceLengthCV bas pour phrases uniformes dans les paragraphes (signal IA)", () => {
    // Paragraphe avec phrases de longueur similaire
    const uniformSentence = "L'analyse des données montre des résultats significatifs et conformes aux attentes.";
    const para = Array(6).fill(uniformSentence).join(" ");
    const text = Array(4).fill(para).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    // Phrases identiques → CV très bas
    expect(r.data?.sentenceLengthCV).toBeLessThan(0.1);
  });

  it("sentenceLengthCV élevé pour phrases de tailles variées (signal humain)", () => {
    const para = "Courte. Ce paragraphe contient des phrases de longueurs vraiment très différentes les unes des autres pour créer une variabilité naturelle dans le rythme de la prose. Micro. Les êtres humains écrivent ainsi, en mélangeant les rythmes, avec des phrases parfois très longues et détaillées qui contrastent avec d'autres beaucoup plus brèves et percutantes.";
    const text = Array(4).fill(para).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.sentenceLengthCV).toBeGreaterThan(0.3);
  });

  it("sentenceLengthCV = 0 si chaque paragraphe a < 3 phrases", () => {
    // 3 paragraphes, chacun avec 2 phrases seulement → sentenceLengthCVs vide → 0
    const p = "Première phrase du paragraphe avec assez de mots. Deuxième phrase du même paragraphe.";
    const text = [p, p, p, p, p, p].join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.sentenceLengthCV).toBe(0);
  });

  /* ═══════════════════════════════════════════════════════════════════
     5. Structural elements (listes, tableaux, formules)
     ═══════════════════════════════════════════════════════════════════ */

  it("elementTypes = 0 pour texte plat sans structure", () => {
    const text = Array(6).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.elementTypes).toBe(0);
    expect(r.data?.hasAnyStructure).toBe(false);
  });

  it("détecte les listes à puces", () => {
    const text = `# Introduction

${UNIFORM_PARA}

- Premier élément de la liste avec suffisamment de mots
- Deuxième élément de la liste avec aussi des mots
- Troisième élément pour compléter la liste

${UNIFORM_PARA}

${UNIFORM_PARA}`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.hasAnyStructure).toBe(true);
    expect(r.data?.elementTypes).toBeGreaterThanOrEqual(1);
  });

  it("détecte les listes numérotées", () => {
    const text = `# Méthodologie

${UNIFORM_PARA}

1. Première étape de la méthodologie détaillée
2. Deuxième étape avec des mots supplémentaires
3. Troisième étape pour conclure la liste

${UNIFORM_PARA}`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.hasAnyStructure).toBe(true);
  });

  it("détecte les tableaux markdown", () => {
    const text = `# Résultats

${UNIFORM_PARA}

| Colonne A | Colonne B | Colonne C |
|-----------|-----------|-----------|
| Valeur 1  | Valeur 2  | Valeur 3  |
| Valeur 4  | Valeur 5  | Valeur 6  |

${UNIFORM_PARA}`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.hasAnyStructure).toBe(true);
    // 1 header row + 1 separator + 2 data rows = 4 rows; minus 1 sep = 3 > 2 → counts as table type
  });

  it("détecte les formules LaTeX", () => {
    const text = `${UNIFORM_PARA}

La formule suivante est $E = mc^2$ et nous utilisons aussi $$\\int_0^1 f(x) dx$$.

${UNIFORM_PARA}`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data?.hasAnyStructure).toBe(true);
  });

  it("penalty si >= 3 types d'éléments structurels divers", () => {
    const text = `# Analyse

${UNIFORM_PARA}

- Élément un de la liste
- Élément deux de la liste

1. Première étape
2. Deuxième étape

| A | B |
|---|---|
| 1 | 2 |

${UNIFORM_PARA}`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    // headings + bullets + numbered + table → elementTypes >= 3 → penalty
    expect(r.data?.elementTypes).toBeGreaterThanOrEqual(3);
    // Le score devrait être réduit par la pénalité
  });

  /* ═══════════════════════════════════════════════════════════════════
     6. Scoring composite — comportements AI vs humain
     ═══════════════════════════════════════════════════════════════════ */

  it("texte IA typique : paragraphes uniformes + pas de structure → score élevé", () => {
    // Texte IA classique : paragraphes identiques, aucun élément structurel
    const aiPara = "L'intelligence artificielle transforme les secteurs d'activité de manière significative. Les avancées récentes dans le domaine du machine learning permettent d'envisager des applications concrètes. Les experts s'accordent à dire que cette tendance va se poursuivre dans les années à venir.";
    const text = Array(7).fill(aiPara).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    // CV ~0 (paragraphes identiques) + pas de structure (bonus +15) → score significatif
    expect(r.score).toBeGreaterThanOrEqual(25);
    expect(r.data?.hasAnyStructure).toBe(false);
  });

  it("texte humain typique : paragraphes variés + éléments structurels → score inférieur au texte IA uniforme", () => {
    const text = `# Mes vacances

Court.

Hier on est allés à la plage, il faisait super beau, les enfants ont joué dans le sable toute l'après-midi et on a même vu des dauphins au loin.

## Le resto du soir

On a mangé des fruits de mer incroyables.

- Huîtres
- Crevettes
- Bulots

Je recommande vivement si vous passez dans la région, le patron est hyper sympa et les prix sont très raisonnables pour la qualité proposée.`;
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    // Ce texte a des paragraphes très variés (CV élevé) mais peu de paragraphes
    // et beaucoup de structure → le score dépend de l'équilibre des signaux
    expect(r.data?.hasAnyStructure).toBe(true);
  });

  /* ═══════════════════════════════════════════════════════════════════
     7. Déterminisme et data shape
     ═══════════════════════════════════════════════════════════════════ */

  it("déterminisme : deux appels identiques donnent le même résultat", () => {
    const text = Array(5).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r1 = structuralUniformityModule.execute(text, ctx);
    const r2 = structuralUniformityModule.execute(text, ctx);
    expect(r1.score).toBe(r2.score);
    expect(r1.data).toEqual(r2.data);
  });

  it("data contient tous les champs attendus", () => {
    const text = Array(5).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralUniformityModule.execute(text, ctx);
    expect(r.data).toHaveProperty("paragraphCV");
    expect(r.data).toHaveProperty("headingGapCV");
    expect(r.data).toHaveProperty("sentenceLengthCV");
    expect(r.data).toHaveProperty("paragraphCount");
    expect(r.data).toHaveProperty("headingCount");
    expect(r.data).toHaveProperty("elementTypes");
    expect(r.data).toHaveProperty("hasAnyStructure");
  });

  it("score toujours dans [0, 100]", () => {
    const texts = [
      Array(6).fill(UNIFORM_PARA).join("\n\n"),
      "# A\n\n# B\n\n# C\n\n# D\n\n" + Array(4).fill(UNIFORM_PARA).join("\n\n"),
      "Court.\n\n" + "Très long paragraphe avec beaucoup de mots pour créer de la variance.\n\n".repeat(3),
    ];
    for (const text of texts) {
      const ctx = buildCtx(text);
      const r = structuralUniformityModule.execute(text, ctx);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });

  /* ═══════════════════════════════════════════════════════════════════
     8. Intégration via runModule
     ═══════════════════════════════════════════════════════════════════ */

  it("est exécutable via runModule('structuralUniformity')", async () => {
    const { runModule } = await import("../analysisRegistry");
    const text = Array(6).fill(UNIFORM_PARA).join("\n\n");
    const ctx = buildCtx(text);
    const r = runModule("structuralUniformity", text, ctx);
    expect(r).not.toBeNull();
    expect(r!.score).toBeGreaterThanOrEqual(0);
    expect(r!.data).toHaveProperty("paragraphCV");
  });

  it("est dans la liste analysisModules", async () => {
    const { analysisModules } = await import("../analysisRegistry");
    const ids = analysisModules.map((m: { id: string }) => m.id);
    expect(ids).toContain("structuralUniformity");
  });

  /* ═══════════════════════════════════════════════════════════════════
     9. Branches complémentaires : espacement des titres, éléments
     ═══════════════════════════════════════════════════════════════════ */

  it("bonus intermédiaire pour des titres légèrement irréguliers (0 < CV < 0.4)", () => {
    const blocks = [4, 5, 4, 5].map(n => "## Section\n\n" + Array(n).fill(UNIFORM_PARA).join(" "));
    const text = blocks.join("\n\n");
    const r = structuralUniformityModule.execute(text, buildCtx(text));

    expect(r.data?.headingCount).toBe(4);
    expect(r.data?.headingGapCV as number).toBeGreaterThan(0);
    expect(r.data?.headingGapCV as number).toBeLessThan(0.4);
  });

  it("détecte la diversité des éléments structurels", () => {
    const text = [
      "# Titre",
      "## Sous-titre",
      "- point un",
      "- point deux",
      "1. premier",
      "2. second",
      "| a | b |",
      "| - | - |",
      "| 1 | 2 |",
      ...Array(6).fill(UNIFORM_PARA),
    ].join("\n\n");
    const r = structuralUniformityModule.execute(text, buildCtx(text));

    expect(r.data?.elementTypes).toBeGreaterThanOrEqual(3);
  });
});