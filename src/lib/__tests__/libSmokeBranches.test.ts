import { describe, it } from "vitest";
import { analyzeText } from "../textAnalysis";
import { generateScientificReport, exportReportMarkdown } from "../scientificReport";
import { detectMultiAuthor } from "../multiAuthor";
import { computeScoreContext, generateCausalExplanation, generatePersonalizedRecommendation, enhanceExplanation } from "../causalExplainer";
import { inspectSentence } from "../sentenceInspector";
import { getGoalProfiles, getGoalProfile, compareToGoal } from "../goalProfiles";
import { buildProfile, applyProfile, serializeProfile, parseProfile } from "../writerProfile";
import { computeDiff, compareBeforeAfter } from "../diffEngine";
import { detectBypassAttempt } from "../gptZeroInspired/paraphraseShield";
import { performHumanize } from "../humanizer";
import { detectHumanization } from "../humanizationDetector";
import { analyzeWritingPatterns } from "../writingCoach";
import { analyzeRetrievalComposition } from "../modRetrievalComposition";
import { paraphraseModule } from "../modParaphrase";

const T1 = "Le chat dort sur le canapé. Il rêve de poissons. La nuit tombe. Les lampes s'allument.";
const T2 = "Furthermore, the system works. Moreover, it is fast. Additionally, it is reliable.";
const AR = ("هذا نص عربي طويل جدا. في هذا النص ما هي الإجابة على هذا السؤال؟ ").repeat(20);
const MANY = ("Le chat dort sur le canapé. Il rêve de poissons. La nuit tombe. Les lampes s'allument. ").repeat(15) + "Pourquoi cela ?";
const PARAS = "# Titre\n\n" + Array.from({ length: 30 }, (_, i) => "Paragraphe numéro " + (i + 1) + " avec du texte suffisant pour compter.").join("\n\n") + "\n\n- item un\n- item deux";

describe("lib smoke branches", () => {
  it("scientificReport", () => {
    const r = analyzeText(T1);
    generateScientificReport(r, T1);
    exportReportMarkdown(r, T1);
    const r2 = analyzeText("Le chat dort. Il rêve. La nuit tombe. Les lampes s'allument. C'est simple.");
    generateScientificReport(r2, "Le chat dort. Il rêve. La nuit tombe. Les lampes s'allument. C'est simple.");
  });
  it("multiAuthor", () => { detectMultiAuthor(T1 + " " + T2); });
  it("causalExplainer", () => {
    computeScoreContext("burstiness", 80);
    const r = analyzeText(T1);
    generateCausalExplanation("burstiness", 80, {} as any, "ai");
    generatePersonalizedRecommendation({ metricId: "burstiness", score: 80, category: "structure", recommendation: "r" } as any);
    enhanceExplanation({ metricId: "burstiness", score: 80, category: "structure", recommendation: "r" } as any, {} as any, "ai");
  });
  it("goalProfiles", () => {
    const profiles = getGoalProfiles();
    if (profiles.length) {
      const p = getGoalProfile(profiles[0].id);
      if (p) compareToGoal(analyzeText(T1) as any, p as any);
    }
  });
  it("writerProfile", () => {
    const prof = buildProfile(T1);
    applyProfile(T2, prof);
    const s = serializeProfile(prof);
    parseProfile(s);
  });
  it("diffEngine", () => {
    computeDiff(T1, T2);
    compareBeforeAfter(T1, T2);
  });
  it("paraphraseShield", () => { detectBypassAttempt(T2); });
  it("humanizer", () => { performHumanize(T1, {} as any); });
  it("humanizationDetector", () => { detectHumanization(T1, 50, { sentences: T1.split("."), words: T1.split(/\s+/) }); });
  it("writingCoach", () => { analyzeWritingPatterns(T1); });
  it("retrievalComposition", () => { analyzeRetrievalComposition(T1 + " " + T2); });
  it("arabic", () => { analyzeText(AR); });
  it("short", () => { analyzeText("Hi there."); });
  it("fewQuestions", () => { analyzeText(MANY); });
  it("paras", () => { analyzeText(PARAS); });
  it("paraphraseAr", () => { paraphraseModule.execute(AR, { sentences: AR.split(/[.!?؟]+/).filter(s=>s.trim()), words: AR.split(/\s+/), sentenceLengths: [], wordFreq: new Map(), uniqueWords: new Set(), textLength: AR.length }); });
  it("paraphraseEmpty", () => { paraphraseModule.execute("", { sentences: [], words: [], sentenceLengths: [], wordFreq: new Map(), uniqueWords: new Set(), textLength: 0 }); });
});
