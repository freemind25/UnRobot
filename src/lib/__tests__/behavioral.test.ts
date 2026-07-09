/**
 * Sprint 7 — Tests comportementaux des 17 modules.
 * Vérifie la directionnalité : texte IA → score élevé, texte humain → score bas.
 */
import { describe, it, expect } from "vitest";
import { runModule, type AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

function modScore(id: string, text: string): number {
  return runModule(id, text, buildCtx(text))?.score ?? -1;
}

const AI_CONNECTORS =
  "Il est important de noter que cette approche est cruciale. " +
  "En effet, il convient de souligner l'importance de cette démarche. " +
  "Par ailleurs, les résultats sont remarquables. " +
  "En outre, cette méthode permet de constater des avancées significatives. " +
  "Par conséquent, il est essentiel de poursuivre dans cette direction.";

const AI_GENERIC =
  "In today's rapidly evolving landscape, it is important to leverage cutting-edge solutions. " +
  "This plays a crucial role in shaping the future. " +
  "It is worth noting that these developments offer unprecedented opportunities. " +
  "Delve into the details reveals a testament to innovation. " +
  "In conclusion, embracing this paradigm shift is essential.";

const HUMAN_CASUAL =
  "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. " +
  "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait ! " +
  "Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h. " +
  "Bref, essayez, mais prévoyez un plan B. Franchement, carrément pas mal.";

const HUMAN_CONCRETE =
  "Sophie a présenté les résultats du Q3 à l'équipe de 12 personnes. " +
  "Le chiffre d'affaires a atteint 2,3 millions d'euros, soit +15% par rapport à 2023. " +
  "J'ai vérifié les données avec Marc ce matin. " +
  "Notre bureau à Lyon emploie 45 collaborateurs depuis janvier.";

const HUMAN_VARIED =
  "Court. Un peu plus long maintenant. " +
  "Et voici une phrase nettement plus longue que les précédentes, avec plusieurs clauses et des détails. " +
  "Très court. Une autre phrase de longueur intermédiaire. Bref.";

/* ── Transition / Voice / Perfection ──────────────────────────── */

describe("transition + voice + perfection : IA vs humain", () => {
  it("connecteurs IA → score élevé, humain → bas", () => {
    expect(modScore("transition", AI_CONNECTORS)).toBeGreaterThan(50);
    expect(modScore("transition", HUMAN_CASUAL)).toBeLessThan(20);
  });
  it("phrases génériques LLM → score élevé, humain → bas", () => {
    expect(modScore("voice", AI_GENERIC)).toBeGreaterThan(30);
    expect(modScore("voice", HUMAN_CASUAL)).toBeLessThan(20);
  });
  it("formel sans oralité → score élevé, avec → bas", () => {
    expect(modScore("perfection", AI_CONNECTORS)).toBeGreaterThan(80);
    expect(modScore("perfection", HUMAN_CASUAL)).toBeLessThan(50);
  });
  it("points de suspension font baisser le score de perfection", () => {
    const formal = "Il est important de noter que cette approche est cruciale pour notre société.";
    expect(modScore("perfection", formal + "... Enfin...")).toBeLessThan(modScore("perfection", formal));
  });
});

/* ── Burstiness ──────────────────────────────────────────────── */

describe("burstiness : uniformité des phrases", () => {
  it("phrases uniformes → score élevé (IA)", () => {
    const uniform = Array.from({ length: 8 }, () =>
      "Il est important de souligner que cette approche est cruciale."
    ).join(" ");
    expect(modScore("burstiness", uniform)).toBeGreaterThan(30);
  });
  it("phrases variées → score bas (humain)", () => {
    expect(modScore("burstiness", HUMAN_VARIED)).toBeLessThan(20);
  });
});

/* ── Personalization / Depth ─────────────────────────────────── */

describe("personalization + depth : abstrait vs concret", () => {
  it("texte abstrait → personalisation et depth élevés (IA)", () => {
    expect(modScore("personalization", AI_CONNECTORS)).toBeGreaterThan(50);
    expect(modScore("depth", AI_CONNECTORS)).toBeGreaterThan(50);
  });
  it("texte concret → depth bas", () => {
    expect(modScore("depth", HUMAN_CONCRETE)).toBeLessThan(50);
  });
  it("texte concret < texte abstrait en personalization", () => {
    expect(modScore("personalization", HUMAN_CONCRETE)).toBeLessThan(modScore("personalization", AI_CONNECTORS));
  });
});

/* ── Structure ───────────────────────────────────────────────── */

describe("structure : énumérations et rigidité", () => {
  it("énumérations ordonnées → score élevé", () => {
    const text = "Premièrement, il faut considérer les avantages. " +
      "Deuxièmement, il convient d'examiner les inconvénients. " +
      "Troisièmement, il est essentiel de comparer les résultats. " +
      "Enfin, en conclusion, cette approche est recommandée.";
    expect(modScore("structure", text)).toBeGreaterThan(20);
  });
  it("texte naturel → score bas", () => {
    expect(modScore("structure", HUMAN_CASUAL)).toBeLessThan(20);
  });
});

/* ── PassiveVoice / Repetition ───────────────────────────────── */

describe("passiveVoice + semanticRepetition", () => {
  it("voix passive FR ne crashe pas et retourne [0, 100]", () => {
    const passive = "Les résultats ont été obtenus par l'équipe. " +
      "Les données ont été analysées de manière rigoureuse.";
    const s = modScore("passiveVoice", passive);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(100);
  });
  it("phrases quasi-identiques → bigrammes Jaccard > 0.4 → score > 0", () => {
    const rep = Array.from({ length: 4 }, (_, i) =>
      `Il est important de noter que cette approche est très efficace pour le ${["résultat", "donnée", "projet", "travail"][i]}.`
    ).join(" ");
    expect(modScore("semanticRepetition", rep)).toBeGreaterThan(0);
  });
  it("phrases diverses → répétition zéro", () => {
    expect(modScore("semanticRepetition", HUMAN_CASUAL)).toBe(0);
  });
});

/* ── Vocabulary / Paraphrase ─────────────────────────────────── */

describe("vocabulary + paraphrase : répétition et reformulation", () => {
  it("texte répétitif → vocabulaire élevé", () => {
    const rep = Array.from({ length: 10 }, () => "Il est important de noter cette chose.").join(" ");
    expect(modScore("vocabulary", rep)).toBeGreaterThan(50);
  });
  it("vocabulaire riche → score bas", () => {
    expect(modScore("vocabulary", HUMAN_CONCRETE)).toBeLessThan(30);
  });
  it("signaux de paraphrase → score positif", () => {
    const text = "La mise en œuvre de cette stratégie est essentielle. " +
      "La mise en place du dispositif a permis d'aboutir. " +
      "Il convient de contribuer à l'amélioration des résultats.";
    expect(modScore("paraphrase", text)).toBeGreaterThan(0);
  });
  it("texte direct → paraphrase zéro", () => {
    expect(modScore("paraphrase", HUMAN_CASUAL)).toBe(0);
  });
});

/* ── ParagraphBalance / Perplexity / Compression ─────────────── */

describe("paragraphBalance : uniformité des paragraphes", () => {
  it("paragraphes uniformes → score élevé", () => {
    const text = Array.from({ length: 5 }, () =>
      "Ceci est un paragraphe de taille relativement uniforme pour le test."
    ).join("\n\n");
    expect(modScore("paragraphBalance", text)).toBeGreaterThan(20);
  });
  it("un seul paragraphe → score zéro", () => {
    expect(modScore("paragraphBalance", HUMAN_CASUAL)).toBe(0);
  });
  it("paragraphes variés < paragraphes uniformes", () => {
    const varied = "Court.\n\n" + Array.from({ length: 20 }, () => "mot").join(" ") +
      "\n\nMoyen.\n\n" + Array.from({ length: 50 }, () => "mot").join(" ");
    const uniform = Array.from({ length: 4 }, () =>
      Array.from({ length: 15 }, () => "mot").join(" ")
    ).join("\n\n");
    expect(modScore("paragraphBalance", varied)).toBeLessThan(modScore("paragraphBalance", uniform));
  });
});

describe("perplexity + compressionRatio", () => {
  it("mots courants → perplexité élevée", () => {
    const common = "Le texte est de la forme du type de la chose de l'endroit de la personne. " +
      "Il est dans le pour la et la chose en de la.";
    expect(modScore("perplexity", common)).toBeGreaterThan(modScore("perplexity", HUMAN_CONCRETE));
  });
  it("texte redondant → compression élevée", () => {
    const redundant = Array.from({ length: 8 }, () =>
      "Il est important de noter que cette approche est importante."
    ).join(" ");
    expect(modScore("compressionRatio", redundant)).toBeGreaterThan(modScore("compressionRatio", HUMAN_CASUAL));
  });
});

/* ── Cohérence inter-modules ─────────────────────────────────── */

describe("agrégation : cohérence inter-modules", () => {
  it("texte IA domine sur plusieurs signaux simultanés", () => {
    const s = { transition: modScore("transition", AI_CONNECTORS), voice: modScore("voice", AI_GENERIC),
      perfection: modScore("perfection", AI_CONNECTORS), structure: modScore("structure",
        "Premièrement il faut. Deuxièmement il convient. Enfin en conclusion.") };
    expect(Object.values(s).filter((v) => v > 20).length).toBeGreaterThanOrEqual(3);
  });
  it("texte humain a des scores bas globalement", () => {
    const s = { transition: modScore("transition", HUMAN_CASUAL), voice: modScore("voice", HUMAN_CASUAL),
      perfection: modScore("perfection", HUMAN_CASUAL), paraphrase: modScore("paraphrase", HUMAN_CASUAL),
      repetition: modScore("semanticRepetition", HUMAN_CASUAL) };
    for (const [id, v] of Object.entries(s))
      expect(v, `module ${id} devrait être bas pour texte humain`).toBeLessThan(30);
  });
});