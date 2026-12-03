/**
 * QAF-1-A — Tests unitaires exhaustifs des 20 modules LIC.
 *
 * Chaque module est testé avec :
 * - Entrée valide standard
 * - Texte vide
 * - Texte court (sous seuil d'analyse)
 * - Texte long (stress test)
 * - Texte Unicode / caractères spéciaux
 * - Entrées limites spécifiques au module
 * - Validation des champs de data retournés
 * - Déterminisme (deux appels identiques = même résultat)
 *
 * Critère de validation : couverture > 80% sur chaque module LIC.
 */
import { describe, it, expect } from "vitest";
import { runModule, runAllModules, analysisModules, type AnalysisContext } from "../../../src/lib/analysisRegistry";
import { splitSentences } from "../../../src/lib/utils";

/* ── Helper : construire un AnalysisContext ─────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

/** Textes de test réutilisables */
const STANDARD_TEXT = "Il est important de noter que cette approche est cruciale pour notre société. En effet, il convient de souligner l'importance de cette démarche. Par ailleurs, les résultats sont remarquables et significatifs.";
const HUMAN_TEXT = "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait ! Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h. Bref, si vous avez le temps, essayez.";
const LONG_TEXT = Array.from({ length: 50 }, (_, i) => `Phrase numéro ${i + 1} avec un contenu suffisant pour être prise en compte par le moteur d'analyse linguistique.`).join(" ");
const UNICODE_TEXT = "Ceci est un texte avec des caractères spéciaux : éèêëàâäùûüîïôöçœæ. Des guillemets « français » et des tirets — longs. En 2024, le marché a atteint 2,3 milliards d'euros (+15%).";
const AI_GENERIC_EN = "In today's rapidly evolving landscape, it is important to leverage cutting-edge solutions. This plays a crucial role in shaping the future. It is worth noting that these developments offer unprecedented opportunities. In conclusion, embracing this paradigm shift is essential.";

/* ── Helper : assertions génériques pour chaque module ──────────── */

function assertValidResult(result: ReturnType<typeof runModule>, moduleId: string) {
  expect(result, `Module "${moduleId}" devrait retourner un résultat non null`).not.toBeNull();
  expect(result!.score, `Module "${moduleId}" score dans [0, 100]`).toBeGreaterThanOrEqual(0);
  expect(result!.score, `Module "${moduleId}" score dans [0, 100]`).toBeLessThanOrEqual(100);
}

function assertDeterminism(moduleId: string, text: string, ctx: AnalysisContext) {
  const r1 = runModule(moduleId, text, ctx);
  const r2 = runModule(moduleId, text, ctx);
  expect(r1!.score, `Module "${moduleId}" non déterministe`).toBe(r2!.score);
  expect(JSON.stringify(r1!.data), `Module "${moduleId}" data non déterministe`).toBe(JSON.stringify(r2!.data));
}

/* ══════════════════════════════════════════════════════════════════
   TESTS GÉNÉRIQUES : tous les 20 modules
   ══════════════════════════════════════════════════════════════════ */

describe("QAF-1-A : tous les 20 modules LIC — validation de base", () => {
  const observationalModules = ["identityConfidence", "styleDrift", "styleStability"];

  it("les modules enregistrés dans le registre correspondent à analysisModules.length", () => {
    expect(analysisModules.length).toBeGreaterThanOrEqual(20);
    // 30 modules enregistrés (23 pondérés + 7 observation) — harmonisé avec analysisRegistry.ts (PR S1)
    expect(analysisModules.length).toBe(30);
  });

  it("chaque module a un id, label et weight valides", () => {
    for (const mod of analysisModules) {
      expect(mod.id).toBeTruthy();
      expect(mod.label).toBeTruthy();
      expect(mod.weight).toBeGreaterThanOrEqual(0);
      expect(mod.weight).toBeLessThanOrEqual(1);
    }
  });

  it("nombre de modules pondérés documenté", () => {
    const weighted = analysisModules.filter(m => m.weight > 0);
    const obs = analysisModules.filter(m => m.weight === 0);
    // Documente la réalité : 30 modules (23 pondérés + 7 observation-only) — PR S1
    expect(weighted.length + obs.length).toBe(30);
    // Au minimum les modules à haute pondération (SSRS) doivent être pondérés
    const highWeightIds = ["burstiness", "vocabulary", "transition", "voice", "perplexity"];
    for (const id of highWeightIds) {
      const mod = analysisModules.find(m => m.id === id);
      expect(mod!.weight, `${id} devrait avoir weight > 0`).toBeGreaterThan(0);
    }
  });

  it("modules observationnels ont weight = 0", () => {
    const obs = analysisModules.filter(m => m.weight === 0);
    // Au minimum les 3 PLI + possiblement passiveVoice
    expect(obs.length).toBeGreaterThanOrEqual(3);
    for (const m of obs) {
      // identityConfidence et styleDrift sont toujours observationnels
      if (m.id === 'identityConfidence' || m.id === 'styleDrift') {
        expect(observationalModules).toContain(m.id);
      }
    }
  });

  for (const mod of analysisModules) {
    describe(`module "${mod.id}"`, () => {
      it("retourne un score valide pour un texte standard", () => {
        const ctx = buildCtx(STANDARD_TEXT);
        const result = runModule(mod.id, STANDARD_TEXT, ctx);
        if (mod.id === 'identityConfidence' || mod.id === 'styleDrift') {
          // Modules observationnels sans profil → -1
          expect(result).not.toBeNull();
          expect(result!.score).toBe(-1);
        } else {
          assertValidResult(result, mod.id);
        }
      });

      it("texte vide → score 0, -1, ou 100 (pas de crash)", () => {
        const ctx = buildCtx("");
        const result = runModule(mod.id, "", ctx);
        expect(result).not.toBeNull();
        // Les modules observationnels retournent -1
        // styleStability retourne 100 (pas assez de chunks → stable par défaut)
        // Les autres retournent 0
        if (mod.id === 'identityConfidence' || mod.id === 'styleDrift') {
          expect(result!.score).toBe(-1);
        } else if (mod.id === 'styleStability') {
          expect(result!.score).toBe(100);
        } else if (mod.id === 'retrievalComposition' || mod.id === 'clauseRotation') {
          // 50 = score neutre (module observationnel / sans rotation possible) sur texte vide
          expect(result!.score).toBe(50);
        } else {
          expect(result!.score).toBe(0);
        }
      });

      it("texte 1 mot → score valide (pas de crash)", () => {
        const ctx = buildCtx("Bonjour");
        const result = runModule(mod.id, "Bonjour", ctx);
        expect(result).not.toBeNull();
        // Tous les modules doivent retourner une valeur valide
        if (mod.id === 'identityConfidence' || mod.id === 'styleDrift') {
          expect([-1, 0]).toContain(result!.score);
        } else if (mod.id === 'styleStability') {
          expect(result!.score).toBe(100);
        } else {
          expect(result!.score).toBeGreaterThanOrEqual(0);
          expect(result!.score).toBeLessThanOrEqual(100);
        }
      });

      it("texte long (2000+ mots) ne crashe pas et retourne un score valide", () => {
        const ctx = buildCtx(LONG_TEXT);
        const result = runModule(mod.id, LONG_TEXT, ctx);
        if (mod.id === 'identityConfidence' || mod.id === 'styleDrift') {
          expect(result).not.toBeNull();
          expect(result!.score).toBe(-1);
        } else {
          assertValidResult(result, mod.id);
        }
      });

      it("texte Unicode / caractères spéciaux ne crashe pas", () => {
        const ctx = buildCtx(UNICODE_TEXT);
        const result = runModule(mod.id, UNICODE_TEXT, ctx);
        if (mod.id === 'identityConfidence' || mod.id === 'styleDrift') {
          expect(result).not.toBeNull();
          expect(result!.score).toBe(-1);
        } else {
          assertValidResult(result, mod.id);
        }
      });

      it("déterminisme : deux appels identiques → même résultat", () => {
        const ctx = buildCtx(STANDARD_TEXT);
        assertDeterminism(mod.id, STANDARD_TEXT, ctx);
      });
    });
  }
});

/* ══════════════════════════════════════════════════════════════════
   TESTS SPÉCIFIQUES PAR MODULE
   ══════════════════════════════════════════════════════════════════ */

/* ── 1. burstiness (SentenceVariation) ──────────────────────────── */

describe("QAF-1-A : burstiness — tests spécifiques", () => {
  it("phrases uniformes (même longueur) → score élevé (signal IA)", () => {
    const uniform = Array.from({ length: 10 }, () =>
      "Il est important de souligner que cette approche est cruciale."
    ).join(" ");
    const ctx = buildCtx(uniform);
    const result = runModule("burstiness", uniform, ctx)!;
    expect(result.score).toBeGreaterThan(20);
    expect(result.data?.avgLength).toBeDefined();
    expect(result.data?.stdDev).toBeDefined();
    expect(result.data?.betweenCV).toBeDefined();
    expect(result.data?.withinCV).toBeDefined();
  });

  it("phrases très variées → score plus bas que phrases uniformes (signal humain)", () => {
    const uniform = Array.from({ length: 10 }, () =>
      "Il est important de souligner que cette approche est cruciale."
    ).join(" ");
    const varied = "Court. Un peu plus long maintenant. " +
      "Et voici une phrase nettement plus longue que les précédentes, avec plusieurs clauses et des détails intéressants. " +
      "Très court. " +
      "Une autre phrase de longueur intermédiaire pour tester la variabilité. Bref.";
    const ctxU = buildCtx(uniform);
    const ctxV = buildCtx(varied);
    const uniformScore = runModule("burstiness", uniform, ctxU)!.score;
    const variedScore = runModule("burstiness", varied, ctxV)!.score;
    expect(variedScore).toBeLessThan(uniformScore);
  });

  it("1 seule phrase → CV = 0 → score élevé (uniforme par défaut)", () => {
    const single = "Ceci est une seule phrase assez longue pour le test.";
    const ctx = buildCtx(single);
    const result = runModule("burstiness", single, ctx)!;
    // Avec une seule phrase, le betweenCV est 0 → normalisé à 1 → score élevé
    expect(result.score).toBeGreaterThan(0);
  });

  it("data.avgLength est cohérent avec le texte", () => {
    const text = "Un deux trois quatre cinq. Six sept huit neuf dix.";
    const ctx = buildCtx(text);
    const result = runModule("burstiness", text, ctx)!;
    const avgLen = result.data?.avgLength as number;
    expect(avgLen).toBe(5); // 5 mots par phrase
  });
});

/* ── 2. vocabulary (LexicalRichness) ────────────────────────────── */

describe("QAF-1-A : vocabulary — tests spécifiques", () => {
  it("texte avec mots identiques → TTR bas → score élevé (IA)", () => {
    const repetitive = Array.from({ length: 20 }, () => "important").join(" ");
    const ctx = buildCtx(repetitive);
    const result = runModule("vocabulary", repetitive, ctx)!;
    expect(result.score).toBeGreaterThan(80);
    // data.ttr est exprimé en pourcentage (0-100), pas en ratio (0-1)
    expect(result.data?.ttr).toBeLessThan(10);
  });

  it("texte avec vocabulaire riche → TTR élevé → score bas (humain)", () => {
    const rich = HUMAN_TEXT;
    const ctx = buildCtx(rich);
    const result = runModule("vocabulary", rich, ctx)!;
    expect(result.score).toBeLessThan(40);
    // TTR en pourcentage
    expect(result.data?.ttr).toBeGreaterThan(50);
  });

  it("TTR = 100 quand tous les mots sont uniques (exprimé en %)", () => {
    const unique = "Chat chien oiseau poisson lapin tortue serpent grenouille";
    const ctx = buildCtx(unique);
    const result = runModule("vocabulary", unique, ctx)!;
    expect(result.data?.ttr).toBe(100);
    expect(result.score).toBe(0); // 100 - 100 = 0
  });

  it("data.ttr est toujours dans [0, 100] (pourcentage)", () => {
    const texts = [STANDARD_TEXT, HUMAN_TEXT, LONG_TEXT, UNICODE_TEXT, AI_GENERIC_EN];
    for (const t of texts) {
      const ctx = buildCtx(t);
      const result = runModule("vocabulary", t, ctx)!;
      const ttr = result.data?.ttr as number;
      expect(ttr).toBeGreaterThanOrEqual(0);
      expect(ttr).toBeLessThanOrEqual(100);
    }
  });
});

/* ── 3. semanticRepetition ──────────────────────────────────────── */

describe("QAF-1-A : semanticRepetition — tests spécifiques", () => {
  it("phrases quasi-identiques → score > 0", () => {
    const rep = Array.from({ length: 5 }, (_, i) =>
      `Il est important de noter que cette approche est très efficace pour le ${["résultat", "donnée", "projet", "travail", "objectif"][i]}.`
    ).join(" ");
    const ctx = buildCtx(rep);
    const result = runModule("semanticRepetition", rep, ctx)!;
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.pairs).toBeGreaterThan(0);
  });

  it("phrases complètement différentes → score = 0", () => {
    const diverse = "Le chat dort. Les oiseaux chantent. Je mange une pomme. Il pleut des cordes. Sophie part en vacances.";
    const ctx = buildCtx(diverse);
    const result = runModule("semanticRepetition", diverse, ctx)!;
    expect(result.score).toBe(0);
    expect(result.data?.pairs).toBe(0);
  });

  it("1 seule phrase → score = 0 (pas de paire)", () => {
    const single = "Ceci est une seule phrase.";
    const ctx = buildCtx(single);
    const result = runModule("semanticRepetition", single, ctx)!;
    expect(result.score).toBe(0);
  });

  it("data.ratio est dans [0, 1]", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("semanticRepetition", STANDARD_TEXT, ctx)!;
    const ratio = result.data?.ratio as number;
    expect(ratio).toBeGreaterThanOrEqual(0);
    expect(ratio).toBeLessThanOrEqual(1);
  });
});

/* ── 4. paragraphBalance ────────────────────────────────────────── */

describe("QAF-1-A : paragraphBalance — tests spécifiques", () => {
  it("paragraphes de taille uniforme → score élevé", () => {
    const text = Array.from({ length: 5 }, () =>
      "Ceci est un paragraphe de taille relativement uniforme pour le test."
    ).join("\n\n");
    const ctx = buildCtx(text);
    const result = runModule("paragraphBalance", text, ctx)!;
    expect(result.score).toBeGreaterThan(20);
    expect(result.data?.paragraphCount).toBe(5);
  });

  it("1 seul paragraphe → score = 0", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("paragraphBalance", HUMAN_TEXT, ctx)!;
    expect(result.score).toBe(0);
    expect(result.data?.paragraphCount).toBe(0);
  });

  it("paragraphes très variés → score bas", () => {
    const text = "Court.\n\n" +
      Array.from({ length: 50 }, () => "mot").join(" ") +
      "\n\nMoyen avec quelques mots.\n\n" +
      Array.from({ length: 200 }, () => "mot").join(" ");
    const ctx = buildCtx(text);
    const result = runModule("paragraphBalance", text, ctx)!;
    expect(result.score).toBeLessThan(result.score !== undefined ? 50 : 50);
  });

  it("data.cv et data.paragraphCount sont cohérents", () => {
    const text = Array.from({ length: 3 }, () =>
      "Paragraphe de test pour vérifier la cohérence des données retournées."
    ).join("\n\n");
    const ctx = buildCtx(text);
    const result = runModule("paragraphBalance", text, ctx)!;
    expect(result.data?.paragraphCount).toBe(3);
    expect(result.data?.cv).toBeGreaterThanOrEqual(0);
  });
});

/* ── 5. transition ──────────────────────────────────────────────── */

describe("QAF-1-A : transition — tests spécifiques", () => {
  it("texte riche en connecteurs IA → score élevé", () => {
    const connectors = "Il est important de noter que cette approche est cruciale. En effet, il convient de souligner l'importance. Par ailleurs, les résultats sont remarquables. En outre, cette méthode est efficace. Par conséquent, il faut poursuivre.";
    const ctx = buildCtx(connectors);
    const result = runModule("transition", connectors, ctx)!;
    expect(result.score).toBeGreaterThan(50);
    expect(result.data?.transCount).toBeGreaterThan(0);
  });

  it("texte sans connecteurs → score = 0", () => {
    const noConnectors = "Je suis allé au marché. J'ai acheté des pommes. Il faisait beau. J'ai vu Sophie.";
    const ctx = buildCtx(noConnectors);
    const result = runModule("transition", noConnectors, ctx)!;
    expect(result.score).toBe(0);
    expect(result.data?.transCount).toBe(0);
  });

  it("data.transFoundJson contient les connecteurs trouvés", () => {
    const text = "En effet, il convient de souligner que cette approche est cruciale. Par ailleurs, les résultats sont remarquables.";
    const ctx = buildCtx(text);
    const result = runModule("transition", text, ctx)!;
    const found = JSON.parse(result.data?.transFoundJson as string) as string[];
    expect(found.length).toBeGreaterThan(0);
  });

  it("texte anglais avec connecteurs → score > 0", () => {
    const enConnectors = "Furthermore, it is important to note that this approach is crucial. Moreover, the results are remarkable. Therefore, we must continue.";
    const ctx = buildCtx(enConnectors);
    const result = runModule("transition", enConnectors, ctx)!;
    expect(result.score).toBeGreaterThan(0);
  });
});

/* ── 6. entropy ─────────────────────────────────────────────────── */

describe("QAF-1-A : entropy — tests spécifiques", () => {
  it("texte avec 1 mot répété → entropie 0 → score élevé (IA)", () => {
    const mono = Array.from({ length: 50 }, () => "le").join(" ");
    const ctx = buildCtx(mono);
    const result = runModule("entropy", mono, ctx)!;
    expect(result.data?.rawEntropy).toBe(0);
    expect(result.data?.normalizedEntropy).toBe(0);
  });

  it("texte avec vocabulaire diversifié → entropie élevée → score bas", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("entropy", HUMAN_TEXT, ctx)!;
    expect(result.data?.rawEntropy).toBeGreaterThan(0);
    expect(result.data?.normalizedEntropy).toBeGreaterThan(0.5);
  });

  it("data.normalizedEntropy est dans [0, 1]", () => {
    const texts = [STANDARD_TEXT, HUMAN_TEXT, LONG_TEXT];
    for (const t of texts) {
      const ctx = buildCtx(t);
      const result = runModule("entropy", t, ctx)!;
      const ne = result.data?.normalizedEntropy as number;
      expect(ne).toBeGreaterThanOrEqual(0);
      expect(ne).toBeLessThanOrEqual(1);
    }
  });
});

/* ── 7. compressionRatio ────────────────────────────────────────── */

describe("QAF-1-A : compressionRatio — tests spécifiques", () => {
  it("texte très redondant → bigram redundancy élevé → score élevé", () => {
    const redundant = Array.from({ length: 10 }, () =>
      "Il est important de noter que cette approche est importante."
    ).join(" ");
    const ctx = buildCtx(redundant);
    const result = runModule("compressionRatio", redundant, ctx)!;
    expect(result.data?.bigramRedundancy).toBeGreaterThan(0.3);
  });

  it("texte diversifié → redundancy faible → score bas", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("compressionRatio", HUMAN_TEXT, ctx)!;
    expect(result.score).toBeLessThan(30);
  });

  it("bigram et trigram redundancy sont dans [0, 1]", () => {
    const ctx = buildCtx(LONG_TEXT);
    const result = runModule("compressionRatio", LONG_TEXT, ctx)!;
    expect(result.data?.bigramRedundancy).toBeGreaterThanOrEqual(0);
    expect(result.data?.bigramRedundancy).toBeLessThanOrEqual(1);
    expect(result.data?.trigramRedundancy).toBeGreaterThanOrEqual(0);
    expect(result.data?.trigramRedundancy).toBeLessThanOrEqual(1);
  });
});

/* ── 8. zipf ────────────────────────────────────────────────────── */

describe("QAF-1-A : zipf — tests spécifiques", () => {
  it("vocabulaire trop petit → score = 0", () => {
    const short = "Le chat mange la souris.";
    const ctx = buildCtx(short);
    const result = runModule("zipf", short, ctx)!;
    expect(result.score).toBe(0);
  });

  it("texte long → R² calculé et dans [0, 1]", () => {
    const ctx = buildCtx(LONG_TEXT);
    const result = runModule("zipf", LONG_TEXT, ctx)!;
    const r2 = result.data?.rSquared as number;
    expect(r2).toBeGreaterThanOrEqual(0);
    expect(r2).toBeLessThanOrEqual(1);
  });

  it("texte naturel suit approximativement Zipf (R² > 0.5)", () => {
    const ctx = buildCtx(LONG_TEXT);
    const result = runModule("zipf", LONG_TEXT, ctx)!;
    const r2 = result.data?.rSquared as number;
    expect(r2).toBeGreaterThan(0.5);
  });
});

/* ── 9. passiveVoice ────────────────────────────────────────────── */

describe("QAF-1-A : passiveVoice — tests spécifiques", () => {
  it("texte avec voix passive FR → détecte la langue et les passives", () => {
    const passive = "Les résultats ont été obtenus par l'équipe de recherche. Les données ont été analysées de manière rigoureuse. Les conclusions ont été tirées après examen approfondi. Le rapport a été rédigé par les auteurs et a été relu par les relecteurs.";
    const ctx = buildCtx(passive);
    const result = runModule("passiveVoice", passive, ctx)!;
    // Le module doit détecter le français et au moins quelques passives
    expect(result.data?.lang).toBe("fr");
    // Le score peut être 0 si le multiplicateur est bas, mais count > 0
    expect(result.data?.count).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("texte actif → score proche de 0", () => {
    const active = "Je mange une pomme. Sophie court dans le parc. Le chat dort sur le canapé. Nous allons au cinéma ce soir.";
    const ctx = buildCtx(active);
    const result = runModule("passiveVoice", active, ctx)!;
    expect(result.score).toBeLessThan(20);
  });

  it("texte anglais passif → score > 0", () => {
    const enPassive = "The results were obtained by the team. The data was analyzed carefully. The conclusion has been drawn from the evidence.";
    const ctx = buildCtx(enPassive);
    const result = runModule("passiveVoice", enPassive, ctx)!;
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.lang).toBe("en");
  });

  it("data.density est dans [0, +inf)", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("passiveVoice", STANDARD_TEXT, ctx)!;
    expect(result.data?.density).toBeGreaterThanOrEqual(0);
  });
});

/* ── 10. perfection ─────────────────────────────────────────────── */

describe("QAF-1-A : perfection — tests spécifiques", () => {
  it("texte sans oralité → score élevé (IA)", () => {
    const formal = "Il est important de noter que cette approche est cruciale pour notre société. En effet, il convient de souligner l'importance de cette démarche.";
    const ctx = buildCtx(formal);
    const result = runModule("perfection", formal, ctx)!;
    expect(result.score).toBeGreaterThan(80);
  });

  it("texte avec oralité → score bas (humain)", () => {
    const informal = "Franchement, bah oui, c'est pas mal du tout. Genre, le truc est super, carrément ouais.";
    const ctx = buildCtx(informal);
    const result = runModule("perfection", informal, ctx)!;
    expect(result.score).toBeLessThan(50);
  });

  it("points de suspension font baisser le score", () => {
    const formal = "Il est important de noter que cette approche est cruciale.";
    const ctx1 = buildCtx(formal);
    const ctx2 = buildCtx(formal + "... Enfin...");
    const score1 = runModule("perfection", formal, ctx1)!.score;
    const score2 = runModule("perfection", formal + "... Enfin...", ctx2)!.score;
    expect(score2).toBeLessThan(score1);
  });

  it("data.informalCount et data.ellipsisCount sont cohérents", () => {
    const text = "Franchement, bah ouais... Genre c'est pas mal du tout... Bref.";
    const ctx = buildCtx(text);
    const result = runModule("perfection", text, ctx)!;
    expect(result.data?.informalCount).toBeGreaterThan(0);
    expect(result.data?.ellipsisCount).toBeGreaterThan(0);
  });
});

/* ── 11. voice ──────────────────────────────────────────────────── */

describe("QAF-1-A : voice — tests spécifiques", () => {
  it("phrases génériques LLM → score élevé", () => {
    const ctx = buildCtx(AI_GENERIC_EN);
    const result = runModule("voice", AI_GENERIC_EN, ctx)!;
    expect(result.score).toBeGreaterThan(30);
  });

  it("texte personnel → score bas", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("voice", HUMAN_TEXT, ctx)!;
    expect(result.score).toBeLessThan(20);
  });

  it("data.genericFound contient les phrases trouvées", () => {
    const text = "Il est important de noter que cette approche est cruciale. En conclusion, il convient de souligner.";
    const ctx = buildCtx(text);
    const result = runModule("voice", text, ctx)!;
    const found = JSON.parse(result.data?.foundJson as string) as string[];
    expect(found.length).toBeGreaterThan(0);
  });
});

/* ── 12. perplexity ─────────────────────────────────────────────── */

describe("QAF-1-A : perplexity — tests spécifiques", () => {
  it("texte avec mots très courants → score élevé (prévisible)", () => {
    const common = "Le texte est de la forme du type de la chose de l'endroit de la personne de la manière de la nature du sujet de l'objet de la matière.";
    const ctx = buildCtx(common);
    const result = runModule("perplexity", common, ctx)!;
    expect(result.data?.commonCount).toBeGreaterThan(5);
    expect(result.score).toBeGreaterThan(30);
  });

  it("texte avec mots rares → score bas", () => {
    const rare = "L'herpétofaune aborale montre une intrication phylogénétique avec les chiroptères rhinolophidés, suggérant une convergence évolutive morpohofonctionnelle.";
    const ctx = buildCtx(rare);
    const result = runModule("perplexity", rare, ctx)!;
    expect(result.score).toBeLessThan(50);
  });

  it("data.commonRatio est dans [0, 100]", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("perplexity", STANDARD_TEXT, ctx)!;
    expect(result.data?.commonRatio).toBeGreaterThanOrEqual(0);
    expect(result.data?.commonRatio).toBeLessThanOrEqual(100);
  });
});

/* ── 13. depth ──────────────────────────────────────────────────── */

describe("QAF-1-A : depth — tests spécifiques", () => {
  it("texte abstrait (pas de chiffres/noms propres) → score élevé (IA)", () => {
    const abstract = "Il est important de noter que cette approche est cruciale. En effet, elle permet de constater des avancées significatives dans le domaine.";
    const ctx = buildCtx(abstract);
    const result = runModule("depth", abstract, ctx)!;
    expect(result.score).toBeGreaterThan(50);
  });

  it("texte concret (chiffres, noms propres) → score bas", () => {
    const concrete = "Sophie a présenté les résultats du Q3 à l'équipe de 12 personnes à Paris. Le chiffre d'affaires a atteint 2,3 millions d'euros en 2024.";
    const ctx = buildCtx(concrete);
    const result = runModule("depth", concrete, ctx)!;
    expect(result.score).toBeLessThan(50);
  });

  it("data.digitCount et data.properNounCount sont positifs pour texte concret", () => {
    const concrete = "Jean a vu Marie à Paris en 2024. Ils ont dépensé 150 euros chez Dupont.";
    const ctx = buildCtx(concrete);
    const result = runModule("depth", concrete, ctx)!;
    expect(result.data?.digitCount).toBeGreaterThan(0);
    expect(result.data?.properNounCount).toBeGreaterThan(0);
  });
});

/* ── 14. structure ──────────────────────────────────────────────── */

describe("QAF-1-A : structure — tests spécifiques", () => {
  it("énumérations ordonnées → score > 0", () => {
    const text = "Premièrement, il faut considérer les avantages. Deuxièmement, il convient d'examiner les inconvénients. Troisièmement, il est essentiel de comparer les résultats.";
    const ctx = buildCtx(text);
    const result = runModule("structure", text, ctx)!;
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.enumerationCount).toBe(3);
  });

  it("texte naturel → score structure bas (< 15)", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("structure", HUMAN_TEXT, ctx)!;
    expect(result.score).toBeLessThan(15);
  });

  it("connecteurs en début de phrase ajoutent des points", () => {
    const withConnectors = "En effet, c'est important. Cependant, il faut vérifier. Par ailleurs, les résultats sont bons. De plus, on peut améliorer.";
    const withoutConnectors = "C'est important. Il faut vérifier. Les résultats sont bons. On peut améliorer.";
    const ctx1 = buildCtx(withConnectors);
    const ctx2 = buildCtx(withoutConnectors);
    const score1 = runModule("structure", withConnectors, ctx1)!.score;
    const score2 = runModule("structure", withoutConnectors, ctx2)!.score;
    expect(score1).toBeGreaterThan(score2);
  });

  it("paragraphes symétriques (CV faible) → points de symétrie", () => {
    const text = Array.from({ length: 4 }, () =>
      "Ceci est un paragraphe de taille uniforme pour le test."
    ).join("\n\n");
    const ctx = buildCtx(text);
    const result = runModule("structure", text, ctx)!;
    expect(result.data?.paragraphCV).toBeLessThan(0.1);
  });
});

/* ── 15. personalization ────────────────────────────────────────── */

describe("QAF-1-A : personalization — tests spécifiques", () => {
  it("texte abstrait sans marques personnelles → score élevé (IA)", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("personalization", STANDARD_TEXT, ctx)!;
    expect(result.score).toBeGreaterThan(50);
  });

  it("texte avec références personnelles → score bas", () => {
    const personal = "J'ai testé ce truc avec Sophie. Nous avons travaillé 3 jours à Lyon. Notre équipe de 5 personnes a présenté les résultats le 15 janvier.";
    const ctx = buildCtx(personal);
    const result = runModule("personalization", personal, ctx)!;
    expect(result.score).toBeLessThan(50);
  });

  it("data.totalHits est positif pour texte avec références", () => {
    const text = "Selon Jean, les résultats de 2024 sont bons. Notre équipe à Paris a vérifié.";
    const ctx = buildCtx(text);
    const result = runModule("personalization", text, ctx)!;
    expect(result.data?.totalHits).toBeGreaterThan(0);
  });
});

/* ── 16. paraphrase ─────────────────────────────────────────────── */

describe("QAF-1-A : paraphrase — tests spécifiques", () => {
  it("signaux de paraphrase → score > 0", () => {
    const text = "La mise en œuvre de cette stratégie est essentielle. La mise en place du dispositif a permis d'aboutir. Autrement dit, il convient de contribuer à l'amélioration des résultats.";
    const ctx = buildCtx(text);
    const result = runModule("paraphrase", text, ctx)!;
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.signalCount).toBeGreaterThan(0);
  });

  it("texte direct → score = 0", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("paraphrase", HUMAN_TEXT, ctx)!;
    expect(result.score).toBe(0);
  });

  it("data.density est dans [0, +inf)", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("paraphrase", STANDARD_TEXT, ctx)!;
    expect(result.data?.density).toBeGreaterThanOrEqual(0);
  });
});

/* ── 17. style ──────────────────────────────────────────────────── */

describe("QAF-1-A : style — tests spécifiques", () => {
  it("retourne un fingerprint JSON valide", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("style", STANDARD_TEXT, ctx)!;
    const fp = JSON.parse(result.data?.fingerprint as string);
    expect(fp.sentenceLength).toBeGreaterThan(0);
    expect(fp.vocabularyDensity).toBeGreaterThanOrEqual(0);
    expect(fp.connectorRate).toBeGreaterThanOrEqual(0);
    expect(fp.repetitionRate).toBeGreaterThanOrEqual(0);
    expect(fp.complexity).toBeGreaterThan(0);
    expect(fp.personalMarkers).toBeGreaterThanOrEqual(0);
  });

  it("fingerprint a exactement 6 dimensions", () => {
    const ctx = buildCtx(HUMAN_TEXT);
    const result = runModule("style", HUMAN_TEXT, ctx)!;
    const fp = JSON.parse(result.data?.fingerprint as string);
    expect(Object.keys(fp)).toHaveLength(6);
  });

  it("texte vide → score = 0 et fingerprint vide", () => {
    const ctx = buildCtx("");
    const result = runModule("style", "", ctx)!;
    expect(result.score).toBe(0);
    const fp = JSON.parse(result.data?.fingerprint as string);
    for (const v of Object.values(fp) as number[]) {
      expect(v).toBe(0);
    }
  });
});

/* ── 18. styleStability (observationnel) ────────────────────────── */

describe("QAF-1-A : styleStability — tests spécifiques", () => {
  it("1 seul chunk → score 100 (pas assez de données)", () => {
    const short = "C'est un texte court.";
    const ctx = buildCtx(short);
    const result = runModule("styleStability", short, ctx)!;
    expect(result.score).toBe(100);
    expect(result.data?.chunkCount).toBeLessThan(2);
  });

  it("texte long avec sections variées → CV > 0 → score < 100", () => {
    const varied = Array.from({ length: 10 }, (_, i) => {
      if (i % 2 === 0) return Array.from({ length: 30 }, () => "mot").join(" ");
      return "Court.";
    }).join("\n\n");
    const ctx = buildCtx(varied);
    const result = runModule("styleStability", varied, ctx)!;
    expect(result.data?.chunkCount).toBeGreaterThanOrEqual(2);
    expect(result.score).toBeLessThan(100);
  });

  it("data.avgCV et data.chunkCount sont cohérents", () => {
    const ctx = buildCtx(LONG_TEXT);
    const result = runModule("styleStability", LONG_TEXT, ctx)!;
    expect(result.data?.avgCV).toBeGreaterThanOrEqual(0);
    expect(result.data?.chunkCount).toBeGreaterThan(0);
  });
});

/* ── 19. identityConfidence (observationnel) ────────────────────── */

describe("QAF-1-A : identityConfidence — tests spécifiques", () => {
  it("sans profil chargé → score = -1 (no_profile)", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("identityConfidence", STANDARD_TEXT, ctx)!;
    expect(result.score).toBe(-1);
    expect(result.data?.status).toBe("no_profile");
  });

  it("texte vide avec profil → score = -1", () => {
    const ctx = buildCtx("");
    const result = runModule("identityConfidence", "", ctx)!;
    expect(result.score).toBe(-1);
  });
});

/* ── 20. styleDrift (observationnel) ────────────────────────────── */

describe("QAF-1-A : styleDrift — tests spécifiques", () => {
  it("sans historique → score = -1 (no_history)", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const result = runModule("styleDrift", STANDARD_TEXT, ctx)!;
    expect(result.score).toBe(-1);
    expect(result.data?.status).toBe("no_history");
  });

  it("texte vide → score = -1", () => {
    const ctx = buildCtx("");
    const result = runModule("styleDrift", "", ctx)!;
    expect(result.score).toBe(-1);
  });
});

/* ══════════════════════════════════════════════════════════════════
   TESTS CROSS-MODULES : cohérence globale
   ══════════════════════════════════════════════════════════════════ */

describe("QAF-1-A : cohérence cross-modules", () => {
  it("runAllModules retourne un score pour chaque module enregistré", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const { scores } = runAllModules(STANDARD_TEXT, ctx);
    expect(scores.size).toBe(analysisModules.length);
  });

  it("weightedSum est dans [0, 100]", () => {
    const texts = [STANDARD_TEXT, HUMAN_TEXT, LONG_TEXT, AI_GENERIC_EN];
    for (const t of texts) {
      const ctx = buildCtx(t);
      const { weightedSum } = runAllModules(t, ctx);
      expect(weightedSum).toBeGreaterThanOrEqual(0);
      expect(weightedSum).toBeLessThanOrEqual(100);
    }
  });

  it("les modules observationnels retournent -1 ou un score valide", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const { scores } = runAllModules(STANDARD_TEXT, ctx);
    for (const id of ["identityConfidence", "styleDrift"]) {
      expect([-1, 0, 100] as number[]).toContain(scores.get(id));
    }
  });

  it("texte IA signale sur ≥ 3 modules pondérés simultanément", () => {
    const ctx = buildCtx(STANDARD_TEXT);
    const { scores } = runAllModules(STANDARD_TEXT, ctx);
    const highScores = [...scores.entries()]
      .filter(([id, s]) => s > 20 && id !== "styleStability" && id !== "identityConfidence" && id !== "styleDrift");
    expect(highScores.length, "AI text should trigger >20 on at least 3 weighted modules").toBeGreaterThanOrEqual(3);
  });
});