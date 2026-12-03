import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { analyzeText, computeModuleContributions } from "../textAnalysis";
import { setResearchMode } from "../researchMode";

const CORPUS: string[] = [
  "Le chat dort sur le canapé du salon. Il rêve de poissons et de voyages lointains. Pourtant, la nuit tombe vite en hiver. Les lampes s'allument une à une dans la rue. Un passant presse le pas, le col relevé. Cependant, personne ne semble pressé de rentrer.",
  "In 2023, 42% of users reported satisfaction. John Smith visited Paris and London. Why do we care? How can we improve? The answer is simple: data, data, data.",
  "Furthermore, it is important to note that comprehensive solutions require careful consideration. Additionally, organizations should consider the implications. In conclusion, the intersection of innovation and practical application creates progress.",
  "I think this is great. My friend said it was amazing. We went to the park yesterday and had a picnic. The sun was shining and the birds were singing. It was a wonderful day.",
  "The system processes requests. Requests are validated. Validated requests are stored. Stored data is retrieved. Retrieved data is displayed. Displayed content is cached.",
  "Bonjour! Comment ça va? Tu as mangé? Je ne sais pas. Peut-être demain. On verra bien. C'est la vie, n'est-ce pas?",
  "Machine learning models require large datasets. Training takes hours. Inference is fast. Accuracy matters. Precision and recall trade off. Cross-validation helps.",
];

// Low vocabulary diversity (triggers dataBelow ttr)
const LOW_VOCAB = "chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat chat";
// Repeated sentences (triggers semanticRepetition dataAbove pairs, highThreshold)
const REPEATED = "Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort. Le chat dort.";
// Many connectors (triggers transition examplesDataKey)
const CONNECTORS = "Furthermore, the system works. Moreover, it is fast. Additionally, it is reliable. However, there are issues. Therefore, we must improve. Consequently, results vary. Nevertheless, progress continues. Thus, we persist.";
// AI-like phrases (triggers pattern hits)
const AI_PHRASES = "In today's rapidly evolving digital landscape, it is important to note that leveraging these tools might help optimize engagement metrics. The key takeaway is that successful implementation depends on thorough understanding.";
// Digits and proper nouns (SUCKS)
const DIGITS = "In 2023, John Smith and Marie Curie visited Paris. The value is 42.5 percent. On January 15, 2024, 100 users joined.";
const PATTERN_TEXT = "Many people think this is true. At the end of the day, various studies show significant improvements. So let's be honest, the secret is here.";
// Punctuation only (triggers words || [])
const PUNCT = "!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?!?";

describe("textAnalysis branches", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { localStorage.clear(); setResearchMode(false); });

  it("covers diverse inputs", () => {
    for (const text of CORPUS) {
      const r = analyzeText(text);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
      computeModuleContributions(r);
    }
  });

  it("covers short text early return", () => {
    const r = analyzeText("too short");
    expect(r.score).toBe(0);
    expect(r.classificationLabel).toBe("Texte trop court pour l'analyse");
  });

  it("covers punctuation-only text", () => {
    const r = analyzeText(PUNCT);
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("covers low vocab and repeated and connectors and ai phrases and digits", () => {
    for (const text of [LOW_VOCAB, REPEATED, CONNECTORS, AI_PHRASES, DIGITS, PATTERN_TEXT]) {
      const r = analyzeText(text);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });

  it("covers research mode weights", () => {
    setResearchMode(true);
    for (const text of CORPUS) {
      const r = analyzeText(text);
      expect(r.score).toBeGreaterThanOrEqual(0);
      computeModuleContributions(r);
    }
    setResearchMode(false);
  });

  it("covers rrf flag enabled and corrupted, with and without research mode", () => {
    for (const rm of [false, true]) {
      if (rm) setResearchMode(true); else setResearchMode(false);
      localStorage.setItem("unrobot-feature-flags", JSON.stringify([{ id: "rrf-fusion", enabled: true }]));
      for (const text of CORPUS) analyzeText(text);
      localStorage.setItem("unrobot-feature-flags", "{bad");
      for (const text of CORPUS) analyzeText(text);
    }
    localStorage.clear();
    setResearchMode(false);
  });

  it("covers computeModuleContributions in research mode", () => {
    setResearchMode(true);
    const r = analyzeText(CORPUS[0]);
    const c = computeModuleContributions(r);
    expect(c).toHaveLength(14);
    setResearchMode(false);
  });
});
