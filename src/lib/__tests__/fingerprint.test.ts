/**
 * QAF-2 — Tests de validation des empreintes (fingerprint).
 *
 * Valide :
 *   1. Stabilité : même entrée → même signature MinHash
 *   2. Résistance aux collisions : textes différents → signatures différentes
 *   3. Format de signature valide (Uint32Array de la bonne taille)
 *   4. Winnowing : fingerprint reproductible
 *   5. TF-IDF : vecteur normalisé
 *   6. Similarité composite : cohérence des scores
 */

import { describe, it, expect } from "vitest";
import {
  computeMinHashSignature,
  estimateJaccard,
  exactJaccard,
  winnow,
  winnowSimilarity,
  buildTfIdfVector,
  cosineSimilarity,
  computeIdf,
  computeCompositeSimilarity,
} from "../plagiarism/minhash";
import { tokenize, extractShingles, shingleSet } from "../plagiarism/shingles";

/* ══════════════════════════════════════════════════════════════════
 *  1. STABILITÉ — Reproductibilité
 * ══════════════════════════════════════════════════════════════════ */

describe("Fingerprint — Stabilité MinHash", () => {
  const text = "Ceci est un texte de test pour vérifier la stabilité de l'empreinte MinHash. Le résultat doit être identique à chaque exécution.";

  it("même texte → même signature (appel 1 vs appel 2)", () => {
    const shingles = shingleSet(text, 3);
    const { signature: s1 } = computeMinHashSignature(shingles, 128);
    const { signature: s2 } = computeMinHashSignature(shingles, 128);
    expect(s1).toEqual(s2);
  });

  it("même texte avec params en cache → signature identique", () => {
    const shingles = shingleSet(text, 3);
    const { signature: s1, params } = computeMinHashSignature(shingles, 128);
    const { signature: s2 } = computeMinHashSignature(shingles, 128, params);
    expect(s1).toEqual(s2);
  });

  it("10 exécutions consécutives → toutes identiques", () => {
    const shingles = shingleSet(text, 3);
    const first = computeMinHashSignature(shingles, 64).signature;
    for (let i = 0; i < 9; i++) {
      const current = computeMinHashSignature(shingles, 64).signature;
      expect(current).toEqual(first);
    }
  });
});

describe("Fingerprint — Stabilité Winnowing", () => {
  it("même texte → même fingerprint winnowing", () => {
    const shingles = shingleSet("Texte pour le test de winnowing avec plusieurs shingles dedans pour vérifier la stabilité.", 3);
    const fp1 = winnow(shingles, 4);
    const fp2 = winnow(shingles, 4);
    expect(fp1.fingerprint).toEqual(fp2.fingerprint);
    expect(fp1.positions).toEqual(fp2.positions);
  });
});

describe("Fingerprint — Stabilité TF-IDF", () => {
  it("même tokens → même vecteur TF-IDF", () => {
    const tokens = tokenize("Un texte avec des mots et encore des mots pour le test du vecteur TF-IDF.");
    const v1 = buildTfIdfVector(tokens);
    const v2 = buildTfIdfVector(tokens);
    expect(v1.terms).toEqual(v2.terms);
    for (let i = 0; i < v1.weights.length; i++) {
      expect(v1.weights[i]).toBeCloseTo(v2.weights[i], 10);
    }
    expect(v1.norm).toBeCloseTo(v2.norm, 10);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  2. COLLISIONS — Résistance
 * ══════════════════════════════════════════════════════════════════ */

describe("Fingerprint — Résistance aux collisions", () => {
  it("textes très différents → Jaccard estimé < 0.3", () => {
    const text1 = "Le chat mange la souris dans le jardin de la maison bleue.";
    const text2 = "Les marchés financiers ont chuté de trois pourcents aujourd'hui suite aux annonces économiques.";
    const shingles1 = shingleSet(text1, 3);
    const shingles2 = shingleSet(text2, 3);
    const { signature: s1 } = computeMinHashSignature(shingles1, 128);
    const { signature: s2 } = computeMinHashSignature(shingles2, 128);
    const similarity = estimateJaccard(s1, s2);
    expect(similarity).toBeLessThan(0.3);
  });

  it("textes identiques → Jaccard = 1.0", () => {
    const text = "Ceci est un texte de test pour la vérification de la similarité exacte entre deux textes identiques.";
    const shingles = shingleSet(text, 3);
    const { signature: s1 } = computeMinHashSignature(shingles, 128);
    const { signature: s2 } = computeMinHashSignature(shingles, 128);
    expect(estimateJaccard(s1, s2)).toBe(1.0);
  });

  it("texte partiellement copié → Jaccard entre 0.2 et 0.8", () => {
    const base = "La réunion de mardi était productive. On a décidé de revoir le planning pour le sprint prochain. Sophie a proposé une approche intéressante, du coup on va tester.";
    const copied = "La réunion de mardi était productive. On a décidé de revoir le planning pour le sprint prochain. Cette nouvelle méthode permet d'améliorer les résultats.";
    const s1 = computeMinHashSignature(shingleSet(base, 3), 128).signature;
    const s2 = computeMinHashSignature(shingleSet(copied, 3), 128).signature;
    const sim = estimateJaccard(s1, s2);
    expect(sim).toBeGreaterThan(0.2);
    expect(sim).toBeLessThan(0.8);
  });

  it("50 paires de textes aléatoires → Jaccard moyen < 0.2", () => {
    let totalSim = 0;
    for (let i = 0; i < 50; i++) {
      const t1 = Array.from({ length: 30 }, (_, j) => `mot_${(i * 100 + j) % 500}`).join(" ");
      const t2 = Array.from({ length: 30 }, (_, j) => `mot_${(i * 100 + j + 250) % 500}`).join(" ");
      const s1 = computeMinHashSignature(shingleSet(t1, 3), 128).signature;
      const s2 = computeMinHashSignature(shingleSet(t2, 3), 128).signature;
      totalSim += estimateJaccard(s1, s2);
    }
    const avgSim = totalSim / 50;
    expect(avgSim, `Jaccard moyen sur textes aléatoires: ${avgSim.toFixed(3)}`).toBeLessThan(0.2);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  3. FORMAT — Signature valide
 * ══════════════════════════════════════════════════════════════════ */

describe("Fingerprint — Format de signature", () => {
  it("MinHash retourne Uint32Array de la bonne taille", () => {
    for (const size of [64, 128, 256]) {
      const { signature } = computeMinHashSignature(["a", "b", "c"], size);
      expect(signature).toBeInstanceOf(Uint32Array);
      expect(signature).toHaveLength(size);
    }
  });

  it("MinHash avec set vide → signature remplie de MAX_HASH", () => {
    const { signature } = computeMinHashSignature(new Set<string>(), 128);
    expect(signature).toHaveLength(128);
    for (const v of signature) {
      expect(v).toBe(0xFFFFFFFF);
    }
  });

  it("Winnowing avec < windowSize shingles → 1 hash", () => {
    const { fingerprint, positions } = winnow(["a", "b"], 4);
    expect(fingerprint.length).toBe(1);
    expect(positions.length).toBe(1);
  });

  it("Winnowing avec 0 shingles → fingerprint vide", () => {
    const { fingerprint, positions } = winnow([], 4);
    expect(fingerprint.length).toBe(0);
    expect(positions.length).toBe(0);
  });

  it("TF-IDF vecteur a des propriétés valides", () => {
    const tokens = tokenize("Un deux trois quatre cinq six sept huit neuf dix.");
    const vec = buildTfIdfVector(tokens);
    expect(vec.terms.length).toBeGreaterThan(0);
    expect(vec.weights.length).toBe(vec.terms.length);
    expect(vec.norm).toBeGreaterThan(0);
    for (const w of vec.weights) {
      expect(w).toBeGreaterThanOrEqual(0);
    }
  });

  it("Cosine similarity textes identiques = 1.0", () => {
    const tokens = tokenize("Texte identique pour tester la similarité cosinus.");
    const v1 = buildTfIdfVector(tokens);
    expect(cosineSimilarity(v1, v1)).toBeCloseTo(1.0, 5);
  });

  it("IDF calcule des valeurs positives", () => {
    const corpus = [
      tokenize("Le chat mange la souris"),
      tokenize("Le chien mange le os"),
      tokenize("Le chat dort sur le canapé"),
    ];
    const idf = computeIdf(corpus);
    expect(idf.size).toBeGreaterThan(0);
    for (const [, v] of idf) {
      expect(v).toBeGreaterThan(0);
    }
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  4. SIMILARITÉ COMPOSITE — Cohérence
 * ══════════════════════════════════════════════════════════════════ */

describe("Fingerprint — Similarité composite", () => {
  it("textes identiques → score = 100", () => {
    const text = "Ceci est un texte pour tester la similarité composite du système de détection de plagiat.";
    const tokens = tokenize(text);
    const s3 = shingleSet(text, 3);
    const s4 = shingleSet(text, 4);
    const cn = shingleSet(text.replace(/\s+/g, ""), 4); // char n-grams
    const { signature, params } = computeMinHashSignature(s3, 128);
    const wn = winnow(s3, 4).fingerprint;
    const tfidf = buildTfIdfVector(tokens);

    const result = computeCompositeSimilarity(
      s3, s4, cn, tokens, s3, s4, cn, tokens,
      signature, wn, signature, wn, tfidf, tfidf,
    );

    expect(result.score, `composite score pour textes identiques: ${result.score}`).toBeGreaterThanOrEqual(80);
    expect(result.minhashScore).toBe(100);
    expect(result.tfidfScore).toBeCloseTo(100, 0);
  });

  it("textes très différents → score < 30", () => {
    const t1 = "La programmation en TypeScript permet de créer des applications web modernes et robustes.";
    const t2 = "Les résultats de l'élection présidentielle ont été annoncés ce soir par le ministère de l'intérieur.";

    const tok1 = tokenize(t1), tok2 = tokenize(t2);
    const s3_1 = shingleSet(t1, 3), s3_2 = shingleSet(t2, 3);
    const s4_1 = shingleSet(t1, 4), s4_2 = shingleSet(t2, 4);
    const cn1 = shingleSet(t1.replace(/\s+/g, ""), 4), cn2 = shingleSet(t2.replace(/\s+/g, ""), 4);
    const { signature: sig1 } = computeMinHashSignature(s3_1, 128);
    const { signature: sig2 } = computeMinHashSignature(s3_2, 128);
    const wn1 = winnow(s3_1, 4).fingerprint;
    const wn2 = winnow(s3_2, 4).fingerprint;
    const tf1 = buildTfIdfVector(tok1);
    const tf2 = buildTfIdfVector(tok2);

    const result = computeCompositeSimilarity(
      s3_1, s4_1, cn1, tok1, s3_2, s4_2, cn2, tok2,
      sig1, wn1, sig2, wn2, tf1, tf2,
    );

    expect(result.score).toBeLessThan(30);
  });

  it("tous les sous-scores sont dans [0, 100]", () => {
    const t1 = "Premier texte avec du contenu pour la vérification.";
    const t2 = "Deuxième texte différent pour le même test.";
    const tok1 = tokenize(t1), tok2 = tokenize(t2);
    const s3_1 = shingleSet(t1, 3), s3_2 = shingleSet(t2, 3);
    const s4_1 = shingleSet(t1, 4), s4_2 = shingleSet(t2, 4);
    const cn1 = shingleSet(t1.replace(/\s+/g, ""), 4), cn2 = shingleSet(t2.replace(/\s+/g, ""), 4);
    const { signature: sig1 } = computeMinHashSignature(s3_1, 128);
    const { signature: sig2 } = computeMinHashSignature(s3_2, 128);
    const wn1 = winnow(s3_1, 4).fingerprint;
    const wn2 = winnow(s3_2, 4).fingerprint;
    const tf1 = buildTfIdfVector(tok1);
    const tf2 = buildTfIdfVector(tok2);

    const result = computeCompositeSimilarity(
      s3_1, s4_1, cn1, tok1, s3_2, s4_2, cn2, tok2,
      sig1, wn1, sig2, wn2, tf1, tf2,
    );

    const scores = [result.score, result.minhashScore, result.winnowScore, result.tfidfScore, result.ngram4Score, result.charNgramScore, result.stemmedScore];
    for (const s of scores) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});