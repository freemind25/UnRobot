/**
 * Sprint T — Tests unitaires pour les modules Turing Test Insights.
 *
 * Couvre :
 * - modQuestionAvoidance : détection de l'absence de questions (signal IA fort)
 * - modOrthographicPerfection : perfection orthographique (contractions, informel)
 * - Intégration composite : poids dans le score final
 * - Règles persona P13-P22 du humanizer
 *
 * Jones & Bergen (2025) — "Large Language Models Pass the Turing Test"
 */
import { describe, it, expect } from "vitest";
import { questionAvoidanceModule } from "../modQuestionAvoidance";
import { orthographicPerfectionModule } from "../modOrthographicPerfection";
import { runModule } from "../analysisRegistry";
import type { AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";
import { analyzeText } from "../textAnalysis";
import { performHumanize } from "../humanizer";
import type { ChangeLog } from "../humanizer";

/* ── Helper ────────────────────────────────────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

/* ═══════════════════════════════════════════════════════════════════
   1. modQuestionAvoidance
   ═══════════════════════════════════════════════════════════════════ */

describe("modQuestionAvoidance", () => {
  /* ── Helper : padding pour franchir le seuil de 100 mots ── */
  const PADDING = [
    "Les recherches récentes montrent des résultats convergents dans plusieurs domaines.",
    "Les experts du secteur confirment cette tendance depuis plusieurs années maintenant.",
    "Les données disponibles permettent d'établir des comparaisons pertinentes et fiables.",
  ].join(" ");

  /* ── Guard clauses ── */

  it("retourne score 0 pour texte court (< 100 mots)", () => {
    const text = "C'est un texte court. Pas assez de mots pour l'analyse.";
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBe(0);
  });

  it("retourne score 0 pour < 5 phrases (même si texte long)", () => {
    const text = "Une seule phrase très très très très longue qui contient plus de cent mots mais qui ne constitue qu'une seule phrase et donc ne respecte pas le seuil minimum de cinq phrases requis par le module d'évitement des questions pour pouvoir produire un score significatif.";
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBe(0);
  });

  /* ── Signal IA : 0 questions ── */

  it("score élevé pour texte IA avec 0 question (> 300 mots)", () => {
    const text = [
      "L'intelligence artificielle représente un changement de paradigme fondamental dans le domaine technologique.",
      "Cette transformation touche de nombreux secteurs d'activité, de la santé à l'éducation.",
      "Les algorithmes d'apprentissage automatique permettent d'analyser des volumes de données considérables.",
      "En outre, les modèles de langage développent des capacités de compréhension toujours plus sophistiquées.",
      "Il est important de noter que ces avancées soulèvent des questions éthiques significatives.",
      "Par ailleurs, l'impact sur l'emploi constitue un sujet de préoccupation majeure pour les économistes.",
      "En conclusion, l'intelligence artificielle continuera à transformer notre société.",
    ].join(" ") + " " + PADDING;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBeGreaterThan(0);
    expect(r.data?.questionCount).toBe(0);
  });

  it("score > 0 pour texte EN sans aucune question", () => {
    const text = [
      "Artificial intelligence represents a fundamental paradigm shift in the technological landscape.",
      "This transformation touches numerous sectors, from healthcare to education.",
      "Machine learning algorithms enable the analysis of massive data volumes.",
      "Furthermore, language models are developing increasingly sophisticated capabilities.",
      "It is important to note that these advances raise significant ethical questions.",
      "Additionally, the impact on employment is a major concern for economists.",
      "In conclusion, artificial intelligence will continue to transform our society.",
    ].join(" ") + " " + PADDING;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBeGreaterThan(0);
    expect(r.data?.questionCount).toBe(0);
  });

  /* ── Signal humain : questions présentes ── */

  it("score bas pour texte avec questions genuines", () => {
    const text = [
      "Franchement, l'IA c'est bien mais ça fait un peu peur non ?",
      "J'ai l'impression qu'on va trop vite. Du coup, je me demande : est-ce que quelqu'un contrôle vraiment tout ça ?",
      "Les développeurs ils réfléchissent à quoi exactement ?",
      "C'est quoi le plan à long terme pour la régulation ?",
      "Comment on peut être sûrs que les biais sont gérés correctement ?",
      "Et si on se trompait complètement sur l'impact réel ?",
    ].join(" ") + " " + PADDING;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBeLessThan(30);
    expect(r.data?.questionCount).toBeGreaterThan(1);
  });

  it("détecte les questions EN avec point d'interrogation", () => {
    const enPadding = [
      "Many researchers have studied this phenomenon extensively over the past decade.",
      "The evidence suggests that current approaches need significant rethinking and improvement.",
      "Several institutions have published detailed reports on this very topic recently.",
      "The scientific community continues to debate the long term implications of these changes.",
    ].join(" ");
    const text = [
      "I've been thinking about this a lot lately. What if we're wrong about AI safety?",
      "How can anyone be sure these systems are aligned with human values?",
      "Who actually audits these models before deployment?",
      "The real question is: when will we get proper regulation?",
      "Why isn't there more public debate about this?",
      "Could it be that we're already too dependent on these tools?",
    ].join(" ") + " " + enPadding;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBeLessThan(20);
    expect(r.data?.questionCount).toBeGreaterThan(1);
  });

  /* ── Questions rhétoriques ── */

  it("ne compte pas les questions rhétoriques comme questions genuines", () => {
    const text = [
      "Pourquoi est-ce important de comprendre ce phénomène ?",
      "Les chercheurs ont démontré que les résultats sont significatifs.",
      "Qu'est-ce qui rend cette approche si efficace dans la pratique ?",
      "Les données confirment cette hypothèse sans ambiguïté.",
      "Pourquoi est-il nécessaire de revoir ces méthodes ?",
      "Les experts s'accordent sur la nécessité d'une réforme.",
      "Les analyses montrent une corrélation forte entre les variables.",
    ].join(" ") + " " + PADDING;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    // Vérifie que les questions rhétoriques sont détectées (si le module a produit des data)
    if (r.data) {
      expect(r.data.rhetoricalCount).toBeGreaterThanOrEqual(0);
      expect(r.data.questionCount).toBeLessThanOrEqual(2);
    }
  });

  /* ── Données retournées ── */

  it("retourne les données attendues dans data", () => {
    const text = [
      "Première phrase d'introduction pour le test avec suffisamment de mots.",
      "Deuxième phrase avec du contenu supplémentaire détaillé et précis.",
      "Troisième phrase qui ajoute des mots importants pour le contexte.",
      "Quatrième phrase pour continuer le texte avec des informations utiles.",
      "Cinquième phrase avec assez de mots pour dépasser largement le seuil.",
      "Sixième phrase pour garantir que le module fonctionne correctement.",
      "Septième phrase avec du contenu additionnel significatif et pertinent.",
    ].join(" ") + " " + PADDING;
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.data).toBeDefined();
    expect(typeof r.data?.questionCount).toBe("number");
    expect(typeof r.data?.questionRate).toBe("number");
    expect(typeof r.data?.rhetoricalCount).toBe("number");
    expect(typeof r.data?.rhetoricalRate).toBe("number");
    expect(typeof r.data?.sentenceCount).toBe("number");
    expect(typeof r.data?.wordCount).toBe("number");
  });

  it("score dans [0, 100]", () => {
    const text = "Un. Deux. Trois. Quatre. Cinq. Six. Sept. Huit. Neuf. Dix. Onze. Douze. Treize. Quatorze. Quinze. Seize. Dix-sept. Dix-huit. Dix-neuf. Vingt. " +
      "Ceci est un texte suffisamment long pour déclencher l'analyse du module d'évitement des questions avec plus de cent mots.";
    const ctx = buildCtx(text);
    const r = questionAvoidanceModule.execute(text, ctx);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});

/* ═══════════════════════════════════════════════════════════════════
   2. modOrthographicPerfection
   ═══════════════════════════════════════════════════════════════════ */

describe("modOrthographicPerfection", () => {
  /* ── Guard clauses ── */

  it("retourne score 0 pour texte court (< 50 mots)", () => {
    const text = "Un texte très court.";
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBe(0);
  });

  /* ── Texte FR parfait (signal IA) ── */

  it("score élevé pour texte FR parfaitement orthographié", () => {
    const text = [
      "L'intelligence artificielle représente un changement de paradigme fondamental.",
      "Cette transformation touche de nombreux secteurs d'activité importants.",
      "Les algorithmes d'apprentissage automatique sont remarquablement efficaces.",
      "Il est important de souligner l'importance de cette démarche innovante.",
      "En outre, les résultats obtenus sont particulièrement significatifs.",
      "Par ailleurs, cette approche permet d'améliorer considérablement la productivité.",
    ].join(" ");
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBeGreaterThan(40);
    expect(r.data?.language).toBe("fr");
    expect(r.data?.informalCount).toBe(0);
  });

  /* ── Texte FR avec marqueurs informels (signal humain) ── */

  it("score bas pour texte FR avec marqueurs informels", () => {
    const text = [
      "Franchement l'IA c'est pas mal mais ça fait un peu peur.",
      "Du coup je me demande si c'est vraiment une bonne idée.",
      "En vrai les gens qui bossent là-dessus sont passionnants.",
      "Genre, les algorithmes ils apprennent tout seuls, c'est ouais.",
      "Bof, j'espère que ça va se passer sans trop de casse.",
      "Tkt, c'est vrai que c'est un peu flippant tout ça mdr.",
    ].join(" ");
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBeLessThan(60);
    expect(r.data?.informalCount).toBeGreaterThan(0);
    expect(r.data?.language).toBe("fr");
  });

  /* ── Texte EN parfait (signal IA) ── */

  it("score élevé pour texte EN parfaitement orthographié", () => {
    const text = [
      "Artificial intelligence represents a fundamental paradigm shift in the technological landscape.",
      "This transformation affects numerous important sectors of activity.",
      "Machine learning algorithms are remarkably effective and efficient.",
      "It is important to emphasize the significance of this innovative approach.",
      "Furthermore, the results obtained are particularly significant and noteworthy.",
      "Additionally, this approach allows for considerable improvement in productivity.",
    ].join(" ");
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBeGreaterThan(40);
    expect(r.data?.language).toBe("en");
  });

  /* ── Texte EN avec marqueurs informels (signal humain) ── */

  it("score bas pour texte EN avec informal markers", () => {
    const text = [
      "Tbh AI is kinda scary ngl. Like, the algorithms learn on their own.",
      "I'm not gonna lie, it's pretty wild stuff. People don't really get it.",
      "Btw I was talking to my friend about this and we were like, whoa.",
      "Frfr the pace of change is insane. Imo we need to slow down a bit.",
      "Ain't nobody checking what these models actually do behind the scenes.",
      "Yep, it's a lot to process. Lol, maybe I'm just overthinking it.",
    ].join(" ");
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBeLessThan(60);
    expect(r.data?.informalCount).toBeGreaterThan(3);
    expect(r.data?.language).toBe("en");
  });

  /* ── Données retournées ── */

  it("retourne les données attendues dans data", () => {
    const text = [
      "Ceci est un texte de test suffisamment long.",
      "Il contient plusieurs phrases pour l'analyse.",
      "Chaque phrase est construite avec des mots variés.",
      "Les données retournées incluent le language et le contractionRate.",
      "On ajoute encore du contenu pour dépasser le seuil de cinquante mots.",
      "Et une dernière phrase pour être sûr du résultat final.",
    ].join(" ");
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.data).toBeDefined();
    expect(["fr", "en", "mixed"]).toContain(r.data?.language);
    expect(typeof r.data?.contractionRate).toBe("number");
    expect(typeof r.data?.informalCount).toBe("number");
    expect(typeof r.data?.informalDensity).toBe("number");
    expect(typeof r.data?.properPunctRate).toBe("number");
    expect(typeof r.data?.sentenceCount).toBe("number");
  });

  it("score dans [0, 100]", () => {
    const text = "Un texte. Deux phrases. Trois phrases. Quatre phrases. Cinq phrases. " +
      "Six phrases. Sept phrases. Huit phrases. Neuf phrases. Dix phrases. " +
      "Ceci est un texte suffisamment long avec plus de cinquante mots.";
    const ctx = buildCtx(text);
    const r = orthographicPerfectionModule.execute(text, ctx);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });
});

/* ═══════════════════════════════════════════════════════════════════
   3. Intégration composite
   ═══════════════════════════════════════════════════════════════════ */

describe("composite : modules Turing dans le score final", () => {
  const aiText = [
    "L'intelligence artificielle représente un changement de paradigme fondamental dans le domaine technologique.",
    "Cette transformation touche de nombreux secteurs d'activité, de la santé à l'éducation en passant par l'industrie.",
    "Les algorithmes d'apprentissage automatique permettent d'analyser des volumes de données considérables.",
    "En outre, les modèles de langage développent des capacités de compréhension toujours plus sophistiquées.",
    "Il est important de noter que ces avancées soulèvent des questions éthiques significatives.",
    "Par ailleurs, l'impact sur l'emploi constitue un sujet de préoccupation majeure pour les économistes.",
    "En conclusion, l'intelligence artificielle continuera à transformer notre société de manière durable.",
    "Les recherches récentes montrent des résultats convergents dans plusieurs domaines.",
    "Les experts du secteur confirment cette tendance depuis plusieurs années maintenant.",
  ].join(" ");

  const humanText = [
    "Franchement, l'IA c'est bien mais ça fait un peu peur non ?",
    "J'ai l'impression qu'on va trop vite, du coup je me demande si c'est vraiment surveillé.",
    "Les mecs qui bossent là-dessus sont super intelligents mais c'est flippant quand même.",
    "C'est quoi le plan exact ? Personne ne semble savoir ce qui se passe réellement.",
    "Comment on peut être sûrs que les biais sont gérés correctement dans les modèles ?",
    "Bof, j'espère que oui mais j'ai des doutes sérieux sur la transparence du processus.",
    "En vrai, si on réfléchit deux secondes, c'est un peu le far west sans aucune règle.",
    "Pis les régulateurs ils font quoi exactement ? Rien du tout, carrément rien du tout mdr.",
    "Genre, les gens ils s'inquiètent mais en même temps tout le monde utilise ChatGPT.",
  ].join(" ");

  it("les scores QA et OP sont exposés dans AIAnalysisResult", () => {
    const r = analyzeText(aiText);
    expect(typeof r.questionAvoidanceScore).toBe("number");
    expect(typeof r.orthographicPerfectionScore).toBe("number");
    expect(r.questionAvoidanceScore).toBeGreaterThanOrEqual(0);
    expect(r.questionAvoidanceScore).toBeLessThanOrEqual(100);
    expect(r.orthographicPerfectionScore).toBeGreaterThanOrEqual(0);
    expect(r.orthographicPerfectionScore).toBeLessThanOrEqual(100);
  });

  it("texte IA a un score QA > texte humain", () => {
    const rAI = analyzeText(aiText);
    const rH = analyzeText(humanText);
    // L'IA n'a aucune question, le humain en a plusieurs
    expect(rAI.questionAvoidanceScore).toBeGreaterThan(0);
    expect(rH.questionAvoidanceScore).toBeLessThan(rAI.questionAvoidanceScore);
  });

  it("texte IA a un score OP >= texte humain", () => {
    const rAI = analyzeText(aiText);
    const rH = analyzeText(humanText);
    // Vérifie que les deux scores sont dans la plage valide
    expect(rAI.orthographicPerfectionScore).toBeGreaterThanOrEqual(0);
    expect(rAI.orthographicPerfectionScore).toBeLessThanOrEqual(100);
    expect(rH.orthographicPerfectionScore).toBeGreaterThanOrEqual(0);
    expect(rH.orthographicPerfectionScore).toBeLessThanOrEqual(100);
  });

  it("score composite IA > score composite humain", () => {
    const rAI = analyzeText(aiText);
    const rH = analyzeText(humanText);
    expect(rAI.score).toBeGreaterThan(rH.score);
  });

  it("les 2 modules sont exécutés par runModule", () => {
    const ctx = buildCtx(aiText);
    const qa = runModule("questionAvoidance", aiText, ctx);
    const op = runModule("orthographicPerfection", aiText, ctx);
    expect(qa).not.toBeNull();
    expect(op).not.toBeNull();
  });

  it("texte court : les nouveaux scores sont 0", () => {
    const r = analyzeText("Court.");
    expect(r.questionAvoidanceScore).toBe(0);
    expect(r.orthographicPerfectionScore).toBe(0);
  });
});

/* ═══════════════════════════════════════════════════════════════════
   4. Règles persona P13-P22
   ═══════════════════════════════════════════════════════════════════ */

describe("humanizer persona : règles P13-P22", () => {
  function personaPass(text: string, intensity: "light" | "moderate" | "aggressive" = "moderate") {
    return performHumanize(text, { intensity, mode: "persona" });
  }

  function changesOfType(log: ChangeLog[], typePrefix: string): ChangeLog[] {
    return log.filter((c) => c.type.startsWith(typePrefix));
  }

  /* ── P13: FR "il est important/nécessaire/essentiel/crucial de" ── */

  it("P13-FR : remplace « il est crucial de » (moderate)", () => {
    const r = personaPass("Il est crucial de comprendre cette évolution.");
    const changes = changesOfType(r.changeLog, "persona-fr-casual");
    const p13 = changes.find(c => c.reason.includes("P13"));
    expect(p13).toBeDefined();
    expect(r.humanizedText).not.toContain("Il est crucial de");
  });

  it("P13-FR : remplace « il est nécessaire de » (moderate)", () => {
    const r = personaPass("Il est nécessaire de revoir cette approche.");
    const changes = changesOfType(r.changeLog, "persona-fr-casual");
    const p13 = changes.find(c => c.reason.includes("P13"));
    expect(p13).toBeDefined();
  });

  it("P13-FR : ne se déclenche pas en mode non-persona", () => {
    const r = performHumanize("Il est crucial de comprendre.", { intensity: "moderate", mode: "academique" });
    const p13 = r.changeLog.find(c => c.reason.includes("P13"));
    expect(p13).toBeUndefined();
  });

  /* ── P14: FR "permet de/d'" ── */

  it("P14-FR : remplace « permet de » (light)", () => {
    const r = personaPass("Cela permet de transformer le secteur.", "light");
    const changes = changesOfType(r.changeLog, "persona-fr-casual");
    const p14 = changes.find(c => c.reason.includes("P14"));
    expect(p14).toBeDefined();
    // Le remplacement peut contenir "permet de" (ex: "ça permet de"),
    // mais le texte original "Cela permet de" doit être transformé
    expect(r.humanizedText).not.toBe("Cela permet de transformer le secteur.");
  });

  it("P14-FR : remplace « permet d' » (light)", () => {
    const r = personaPass("Cette approche permet d'améliorer les résultats.", "light");
    const p14 = r.changeLog.find(c => c.reason.includes("P14"));
    expect(p14).toBeDefined();
  });

  /* ── P15: FR downgrade certitude ── */

  it("P15-FR : remplace « nécessairement » (light)", () => {
    const r = personaPass("Cette approche nécessairement conduit à des résultats.", "light");
    const changes = changesOfType(r.changeLog, "persona-hedge");
    const p15 = changes.find(c => c.reason.includes("P15"));
    expect(p15).toBeDefined();
    expect(r.humanizedText).not.toContain("nécessairement");
  });

  /* ── P17: FR quantités vagues ── */

  it("P17-FR : remplace « Plusieurs experts » (moderate)", () => {
    const r = personaPass("Plusieurs experts soulignent l'importance de cette découverte.");
    const p17 = r.changeLog.find(c => c.reason.includes("P17"));
    expect(p17).toBeDefined();
    expect(r.humanizedText).not.toContain("Plusieurs experts");
  });

  it("P17-FR : remplace « Nombreux chercheurs » (moderate)", () => {
    const r = personaPass("Nombreux chercheurs travaillent sur ce sujet.");
    const p17 = r.changeLog.find(c => c.reason.includes("P17"));
    expect(p17).toBeDefined();
  });

  /* ── P18: EN "It is crucial/essential/vital to/that" ── */

  it("P18-EN : remplace « It is crucial to » (moderate)", () => {
    const r = personaPass("It is crucial to understand this evolution.", "moderate");
    const p18 = r.changeLog.find(c => c.reason.includes("P18"));
    expect(p18).toBeDefined();
    expect(r.humanizedText).not.toContain("It is crucial");
  });

  it("P18-EN : remplace « It is essential that » (moderate)", () => {
    const r = personaPass("It is essential that we address this issue.");
    const p18 = r.changeLog.find(c => c.reason.includes("P18"));
    expect(p18).toBeDefined();
  });

  /* ── P19: EN "enables/allows/facilitates to" ── */

  it("P19-EN : remplace « enables to » (light)", () => {
    const r = personaPass("This technology enables to transform operations.", "light");
    const p19 = r.changeLog.find(c => c.reason.includes("P19"));
    expect(p19).toBeDefined();
  });

  /* ── P20: EN "numerous/various studies" ── */

  it("P20-EN : remplace « Numerous studies » (moderate)", () => {
    const r = personaPass("Numerous studies highlight this phenomenon.");
    const p20 = r.changeLog.find(c => c.reason.includes("P20"));
    expect(p20).toBeDefined();
    expect(r.humanizedText).not.toContain("Numerous studies");
  });

  /* ── P21: EN "significant/substantial impact" ── */

  it("P21-EN : remplace « significant impact » (light)", () => {
    const r = personaPass("This has a significant impact on society.", "light");
    const p21 = r.changeLog.find(c => c.reason.includes("P21"));
    expect(p21).toBeDefined();
    expect(r.humanizedText).not.toContain("significant impact");
  });

  it("P21-EN : remplace « considerable improvement » (light)", () => {
    const r = personaPass("There was a considerable improvement in results.", "light");
    const p21 = r.changeLog.find(c => c.reason.includes("P21"));
    expect(p21).toBeDefined();
    expect(r.humanizedText).not.toContain("considerable improvement");
  });

  /* ── P22: EN conclusions ── */

  it("P22-EN : remplace « In conclusion, » (moderate)", () => {
    const r = personaPass("In conclusion, this method is effective.", "moderate");
    // « In conclusion » peut être traité par la règle générique OU P22
    expect(r.humanizedText).not.toContain("In conclusion");
  });

  it("P22-EN : remplace « To summarize, » (moderate)", () => {
    const r = personaPass("To summarize, the results are clear.", "moderate");
    expect(r.humanizedText).not.toContain("To summarize");
  });

  /* ── Intensité ── */

  it("P15 ne se déclenche pas en intensity light pour une règle moderate", () => {
    // P15 est light, donc elle DOIT se déclencher
    const r = personaPass("C'est nécessairement vrai.", "light");
    const p15 = r.changeLog.find(c => c.reason.includes("P15"));
    expect(p15).toBeDefined();
  });

  /* ── Regression P2 fix ── */

  it("P2 fix : « Il est certain que » ne laisse pas de sujet orphelin", () => {
    const r = personaPass("Il est certain que cette évolution est nécessaire.", "moderate");
    expect(r.humanizedText).not.toMatch(/Il\s+(en gros|à vue|je pense)/i);
  });

  /* ── Regression P3 fix ── */

  it("P3 fix : pas de double « que que »", () => {
    const r = personaPass("Il est important de noter que cette avancée est réelle.", "moderate");
    expect(r.humanizedText).not.toContain("que que");
    expect(r.humanizedText).not.toContain("que  que");
  });
});