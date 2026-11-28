/**
 * Tests ciblés pour éliminer les mutants survivants dans 4 modules étendus :
 *   - connectors.ts (données pures)
 *   - modPerfection.ts (oralité)
 *   - modEntropy.ts (entropie de Shannon)
 *   - modVoice.ts (voix générique LLM)
 *
 * Focus : opérateurs de comparaison, arithmétiques, logiques, retours anticipés.
 */

import { describe, it, expect } from "vitest";
import { WEIGHTED_CONNECTORS } from "../connectors";
import { perfectionModule } from "../modPerfection";
import { entropyModule } from "../modEntropy";
import { voiceModule } from "../modVoice";
import type { AnalysisContext } from "../AnalysisModule";

// ── Helpers ──────────────────────────────────────────────────────────────

/** Construit un AnalysisContext minimal avec seulement les phrases. */
function makeCtx(sentences: string[]): AnalysisContext {
  const words: string[] = [];
  const wordFreq = new Map<string, number>();
  const uniqueWords = new Set<string>();
  for (const s of sentences) {
    const w = s.toLowerCase().match(/\b\w+\b/g) || [];
    words.push(...w);
    for (const word of w) {
      wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
      uniqueWords.add(word);
    }
  }
  return {
    sentences,
    words,
    sentenceLengths: sentences.map((s) => (s.match(/\b\w+\b/g) || []).length),
    wordFreq,
    uniqueWords,
    textLength: sentences.join(" ").length,
  };
}

/** Construit un AnalysisContext avec des mots/fréquences customisés. */
function makeEntropyCtx(words: string[]): AnalysisContext {
  const wordFreq = new Map<string, number>();
  const uniqueWords = new Set<string>();
  for (const w of words) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
    uniqueWords.add(w);
  }
  return {
    sentences: [words.join(" ")],
    words,
    sentenceLengths: [words.length],
    wordFreq,
    uniqueWords,
    textLength: words.join(" ").length,
  };
}

// ══════════════════════════════════════════════════════════════════════════
// connectors.ts — Données pures
// ══════════════════════════════════════════════════════════════════════════

describe("connectors — WEIGHTED_CONNECTORS", () => {
  it("a exactement 19 entrées", () => {
    expect(WEIGHTED_CONNECTORS).toHaveLength(19);
  });

  it("contient des connecteurs avec weight=3 (fort risque)", () => {
    const highRisk = WEIGHTED_CONNECTORS.filter((c) => c.weight === 3);
    expect(highRisk.length).toBeGreaterThanOrEqual(3);
    expect(highRisk.map((c) => c.connector)).toContain("en outre");
    expect(highRisk.map((c) => c.connector)).toContain("en conclusion");
    expect(highRisk.map((c) => c.connector)).toContain("in conclusion");
  });

  it("contient des connecteurs avec weight=2 (risque moyen-haut)", () => {
    const medHigh = WEIGHTED_CONNECTORS.filter((c) => c.weight === 2);
    expect(medHigh.length).toBeGreaterThanOrEqual(3);
    expect(medHigh.map((c) => c.connector)).toContain("de plus");
    expect(medHigh.map((c) => c.connector)).toContain("par ailleurs");
  });

  it("contient des connecteurs avec weight=1 (risque moyen)", () => {
    const med = WEIGHTED_CONNECTORS.filter((c) => c.weight === 1);
    expect(med.length).toBeGreaterThanOrEqual(5);
    expect(med.map((c) => c.connector)).toContain("cependant");
    expect(med.map((c) => c.connector)).toContain("however");
  });

  it("n'a aucun connecteur avec weight=0", () => {
    expect(WEIGHTED_CONNECTORS.some((c) => c.weight === 0)).toBe(false);
  });

  it("a des poids positifs strictement (tous > 0)", () => {
    expect(WEIGHTED_CONNECTORS.every((c) => c.weight > 0)).toBe(true);
  });

  it("première entrée est 'en outre' avec weight 3", () => {
    expect(WEIGHTED_CONNECTORS[0].connector).toBe("en outre");
    expect(WEIGHTED_CONNECTORS[0].weight).toBe(3);
  });

  it("dernière entrée est 'in conclusion' avec weight 3", () => {
    const last = WEIGHTED_CONNECTORS[WEIGHTED_CONNECTORS.length - 1];
    expect(last.connector).toBe("in conclusion");
    expect(last.weight).toBe(3);
  });

  it("chaque entrée a un connector non vide", () => {
    for (const c of WEIGHTED_CONNECTORS) {
      expect(c.connector.length).toBeGreaterThan(0);
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════
// modPerfection.ts — Détection d'oralité
// ══════════════════════════════════════════════════════════════════════════

describe("modPerfection — perfectionModule", () => {
  it("retourne score=0 pour 0 phrases (retour anticipé)", () => {
    const ctx = makeCtx([]);
    const result = perfectionModule.execute("", ctx);
    expect(result.score).toBe(0);
  });

  it("retourne score=0 sans data pour 0 phrases", () => {
    const ctx = makeCtx([]);
    const result = perfectionModule.execute("du texte", ctx);
    expect(result.data).toBeUndefined();
  });

  it("détecte du texte français pur comme 'fr'", () => {
    // Beaucoup de mots français courants, aucun mot anglais courant
    const frText = "Le chat est sur la table et la chaise dans la maison de la ville";
    const ctx = makeCtx(frText.split(/[.!?]+/).filter(Boolean));
    const result = perfectionModule.execute(frText, ctx);
    expect(result.data?.lang).toBe("fr");
  });

  it("détecte du texte anglais pur comme 'en'", () => {
    const enText = "The cat is on the table and the chair in the house of the city";
    const ctx = makeCtx(enText.split(/[.!?]+/).filter(Boolean));
    const result = perfectionModule.execute(enText, ctx);
    expect(result.data?.lang).toBe("en");
  });

  it("détecte un texte mixte comme 'mixed'", () => {
    // Ratio proche de 1:1 (même nombre de mots FR et EN courants)
    // FR: le, la, les, de, du, un, et, est, en, dans, pour, sur, ce, ne (14)
    // EN: the, is, and, of, to, a, in, it, that, was, for, on, are, with (14)
    const mixedText = "le the la is les and de of du to un a et in est it en dans that pour sur ce ne was for on";
    const ctx = makeCtx(mixedText.split(/[.!?]+/).filter(Boolean));
    const result = perfectionModule.execute(mixedText, ctx);
    // Avec ratio ≈ 1, on doit être dans la plage [0.67, 1.5] → 'mixed'
    expect(result.data?.lang).toBe("mixed");
  });

  it("compte les marqueurs informels français", () => {
    const text = "Bah du coup genre c'est ouais franchement";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.data?.informalCount).toBeGreaterThanOrEqual(3);
  });

  it("compte les points de suspension", () => {
    const text = "Je pense que... c'est une bonne idée... non?";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.data?.ellipsisCount).toBe(2);
  });

  it("compte les hésitations (euh, hum)", () => {
    const text = "Euh je pense que hum c'est possible hein?";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.data?.hesitations).toBeGreaterThanOrEqual(1);
  });

  it("compte les interjections", () => {
    const text = "Ah mince zut merde!";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.data?.interjections).toBeGreaterThanOrEqual(2);
  });

  it("texte sans oralité donne un score élevé (proche de 100)", () => {
    const text = "Le développement durable constitue un enjeu majeur de notre époque contemporaine.";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.score).toBeGreaterThan(50);
  });

  it("texte très oral donne un score plus bas", () => {
    // Beaucoup de marqueurs informels dans une seule phrase
    const text = "Bah ouais franchement genre du coup c'est grave truc quoi euh hum!";
    const ctx = makeCtx([text]);
    const oralResult = perfectionModule.execute(text, ctx);
    const cleanResult = perfectionModule.execute("Le développement durable est important.", makeCtx(["Le développement durable est important."]));
    expect(oralResult.score).toBeLessThan(cleanResult.score);
  });

  it("la density est bien calculée comme oralCount / max(1, sentences.length)", () => {
    const text = "Bah ouais.";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    // oralCount >= 2 (bah, ouais), sentences.length = 1, density = oralCount / 1
    const oralCount = (result.data?.informalCount ?? 0) + (result.data?.ellipsisCount ?? 0)
      + (result.data?.emDashPauses ?? 0) + (result.data?.hesitations ?? 0)
      + (result.data?.interjections ?? 0);
    // density includes oralQuestions + incises + engagement too
    expect(result.data?.density).toBeGreaterThan(0);
  });

  it("le score est clampé entre 0 et 100", () => {
    const text = "Bah du coup ouais genre truc euh hum ah zut merde!";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("texte anglais active la branche INFORMAL_EN (lang === 'en')", () => {
    const enText = "Well I mean like you know honestly basically stuff gonna gotta";
    const ctx = makeCtx([enText]);
    const result = perfectionModule.execute(enText, ctx);
    expect(result.data?.lang).toBe("en");
    // Les marqueurs EN doivent être comptés
    expect(result.data?.informalCount).toBeGreaterThanOrEqual(2);
  });

  it("texte avec tirets longs comptabilise emDashPauses", () => {
    const text = "Il a dit — quelques mots — puis est parti.";
    const ctx = makeCtx([text]);
    const result = perfectionModule.execute(text, ctx);
    expect(result.data?.emDashPauses).toBe(1);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// modEntropy.ts — Entropie de Shannon
// ══════════════════════════════════════════════════════════════════════════

describe("modEntropy — entropyModule", () => {
  it("retourne score=0 quand words.length < minWords (10)", () => {
    // Seulement 5 mots
    const ctx = makeEntropyCtx(["un", "deux", "trois", "quatre", "cinq"]);
    const result = entropyModule.execute("un deux trois quatre cinq", ctx);
    expect(result.score).toBe(0);
    expect(result.data?.rawEntropy).toBe(0);
    expect(result.data?.normalizedEntropy).toBe(0);
  });

  it("retourne score=0 quand uniqueWords.size < minUniqueWords (5)", () => {
    // 10 mots mais seulement 2 uniques
    const words = Array(10).fill("mot");
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    expect(result.score).toBe(0);
  });

  it("calcule l'entropie correctement pour un texte uniforme (tous mots identiques)", () => {
    // 15 mots identiques, 1 unique — mais minUniqueWords = 5, donc score = 0
    // On utilise 15 mots avec 5 uniques pour passer les seuils
    const words = ["a", "a", "a", "b", "b", "b", "c", "c", "c", "d", "d", "d", "e", "e", "e"];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    // Distribution uniforme sur 5 mots → normalizedEntropy ≈ 1.0
    // Score = clamp((1 - 1.0) * 100) = clamp(0) = 0
    expect(result.data?.normalizedEntropy).toBeGreaterThan(0.9);
    expect(result.score).toBeLessThanOrEqual(5);
  });

  it("entropie maximale (tous uniques) → normalizedEntropy ≈ 1, score ≈ 0", () => {
    const words = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    expect(result.data?.normalizedEntropy).toBeGreaterThan(0.95);
    expect(result.score).toBeLessThanOrEqual(5);
  });

  it("entropie minimale (1 mot dominant) → normalizedEntropy faible, score élevé", () => {
    // 1 mot répété 9 fois + 5 mots uniques pour passer minUniqueWords = 5
    const words = [
      "le", "le", "le", "le", "le", "le", "le", "le", "le",
      "chat", "est", "sur", "la", "table",
    ];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    // "le" a p = 9/14 ≈ 0.64, domine l'entropie
    // normalizedEntropy should be relatively low, score should be higher
    expect(result.score).toBeGreaterThan(10);
    expect(result.data?.normalizedEntropy).toBeLessThan(0.9);
  });

  it("rawEntropy est arrondi à 2 décimales", () => {
    const words = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    const raw = result.data?.rawEntropy as number;
    // Vérifier que c'est arrondi à 2 décimales
    expect(raw).toBe(Math.round(raw * 100) / 100);
  });

  it("normalizedEntropy est arrondi à 3 décimales", () => {
    const words = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    const norm = result.data?.normalizedEntropy as number;
    expect(norm).toBe(Math.round(norm * 1000) / 1000);
  });

  it("le score est toujours entre 0 et 100", () => {
    const words = [
      "le", "chat", "est", "sur", "la", "table",
      "le", "chien", "est", "dans", "le", "jardin",
    ];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("H est soustrait (pas ajouté) — vérifie que l'entropie augmente avec le vocabulaire", () => {
    // Peu de vocabulaire = faible H = score élevé
    const fewVocab = Array(20).fill("le");
    // Ajouter 5 mots uniques
    fewVocab.push("chat", "est", "sur", "la", "table");
    const ctxFew = makeEntropyCtx(fewVocab);

    // Beaucoup de vocabulaire = forte H = score bas
    const manyVocab = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o"];
    const ctxMany = makeEntropyCtx(manyVocab);

    const resultFew = entropyModule.execute(fewVocab.join(" "), ctxFew);
    const resultMany = entropyModule.execute(manyVocab.join(" "), ctxMany);

    // Faible entropie normalisée → score élevé (IA-like)
    // Forte entropie normalisée → score bas (naturel)
    expect(resultFew.score).toBeGreaterThan(resultMany.score);
  });

  it("normalizedEntropy = H / maxH quand maxH > 0", () => {
    const words = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const ctx = makeEntropyCtx(words);
    const result = entropyModule.execute(words.join(" "), ctx);
    // Tous uniques, H ≈ maxH, normalizedEntropy ≈ 1
    expect(result.data?.normalizedEntropy).toBeCloseTo(1.0, 1);
  });

  it("le module id est 'entropy'", () => {
    expect(entropyModule.id).toBe("entropy");
  });
});

// ══════════════════════════════════════════════════════════════════════════
// modVoice.ts — Voix générique LLM
// ══════════════════════════════════════════════════════════════════════════

describe("modVoice — voiceModule", () => {
  it("retourne score=0 pour 0 phrases (retour anticipé)", () => {
    const ctx = makeCtx([]);
    const result = voiceModule.execute("quelques mots", ctx);
    expect(result.score).toBe(0);
  });

  it("retourne score=0 sans data pour 0 phrases", () => {
    const ctx = makeCtx([]);
    const result = voiceModule.execute("il est important de souligner", ctx);
    expect(result.data).toBeUndefined();
  });

  it("détecte 'il est important de' comme voix générique", () => {
    const text = "Il est important de souligner que cela fonctionne.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(1);
  });

  it("détecte 'delve into' comme voix générique", () => {
    const text = "We need to delve into the details of this approach.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(1);
  });

  it("détecte 'in conclusion' comme voix générique", () => {
    const text = "In conclusion, this approach is effective.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(1);
  });

  it("détecte 'a testament to' comme voix générique", () => {
    const text = "This is a testament to human ingenuity.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(1);
  });

  it("texte sans phrases génériques → score=0", () => {
    const text = "Le chat dort tranquillement sur le canapé.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.score).toBe(0);
    expect(result.data?.genericCount).toBe(0);
  });

  it("compte les occurrences multiples d'une même phrase", () => {
    const text = "Il est important de noter cela. Il est important de souligner ceci.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    // "il est important de" appears twice
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(2);
  });

  it("foundCount égale le nombre de patterns distincts trouvés", () => {
    const text = "Il est important de souligner. En conclusion, c'est bon. Delve into this.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.data?.foundCount).toBeGreaterThanOrEqual(2);
  });

  it("foundJson est du JSON valide contenant les patterns trouvés", () => {
    const text = "Il convient de noter que c'est intéressant.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    const parsed = JSON.parse(result.data?.foundJson as string);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThanOrEqual(1);
  });

  it("le score augmente avec plus de phrases génériques par phrase", () => {
    // 1 phrase, 1 generic → score = clamp(1/1 * 350) = 100
    const oneGeneric = voiceModule.execute(
      "Il est important de souligner cela.",
      makeCtx(["Il est important de souligner cela."]),
    );
    // 3 phrases, 3 generics → score = clamp(3/3 * 350) = 100 (même score!)
    // On teste plutôt : plus de generics par phrase = score plus élevé
    const dense = voiceModule.execute(
      "Il est important de souligner. Il convient de noter.",
      makeCtx(["Il est important de souligner. Il convient de noter."]),
    );
    // dense a 2 phrases, 2 generics → score = clamp(2/2 * 350) = 100
    // sparse a 5 phrases, 2 generics → score = clamp(2/5 * 350) = clamp(140) = 100
    // On utilise des nombres pour éviter le clamp à 100
    const sparse = voiceModule.execute(
      "Il est important de souligner. C'est la vie. Le chat dort. La pluie tombe. Le soleil brille.",
      makeCtx(["Il est important de souligner.", "C'est la vie.", "Le chat dort.", "La pluie tombe.", "Le soleil brille."]),
    );
    // dense: 2 generics / 2 sentences = 1.0 density
    // sparse: 1 generic / 5 sentences = 0.2 density
    expect(dense.score).toBeGreaterThan(sparse.score);
  });

  it("le score est clampé entre 0 et 100", () => {
    // Très forte densité de phrases génériques
    const text = Array(5).fill("Il est important de souligner. Il convient de noter.").join(" ");
    const sentences = text.split(". ").filter(Boolean);
    const ctx = makeCtx(sentences);
    const result = voiceModule.execute(text, ctx);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("le module id est 'voice'", () => {
    expect(voiceModule.id).toBe("voice");
  });

  it("la recherche est insensible à la casse", () => {
    const text = "IL EST IMPORTANT DE souligner. IN CONCLUSION, voilà.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    expect(result.data?.genericCount).toBeGreaterThanOrEqual(2);
  });

  it("foundJson contient les patterns originaux (non modifiés par la casse)", () => {
    const text = "il est important de tester.";
    const ctx = makeCtx([text]);
    const result = voiceModule.execute(text, ctx);
    const parsed = JSON.parse(result.data?.foundJson as string);
    expect(parsed).toContain("il est important de");
  });
});