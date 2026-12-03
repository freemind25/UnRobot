import { describe, it } from "vitest";
import { analyzeText } from "../textAnalysis";
import { runModule } from "../analysisRegistry";
import { createSeededRng } from "../rng";
import { syntaxPreferenceModule } from "../modSyntaxPreference";
import { depthModule } from "../modDepth";
import { runForensics } from "../forensicsEngine";
import { smoothWithHMM } from "../gptZeroInspired/hmmSmoother";
import { compareTexts } from "../styleDistance";
import { detectDomain } from "../knowledge/domainTemplates";
import { captureKnowledgeSnapshot, computeEvolutionSummary } from "../observatory/knowledgeEvolution";
import { buildEvidenceGraph, runDetectionSimulation } from "../forensicsEngines";
import { generateFixes } from "../fixEngine";
import { getMetricOptions, getSeverityOptions } from "../knowledge/ruleEditor";
import { extractFeatures } from "../ml/featureExtractor";

const T1 = "Le chat dort sur le canapé. Il rêve de poissons. La nuit tombe. Les lampes s'allument.";

describe("lib branch recovery", () => {
  it("analysisRegistry unknown module", () => {
    const ctx = { sentences: T1.split("."), words: T1.split(/\s+/), sentenceLengths: [], wordFreq: new Map(), uniqueWords: new Set(), textLength: T1.length } as any;
    runModule("nope-module", T1, ctx);
  });
  it("rng zero seed", () => {
    const r = createSeededRng(0);
    r();
  });
  it("syntaxPreference empty sentence", () => {
    const ctx = { sentences: ["", "   ", T1], words: T1.split(/\s+/), sentenceLengths: [], wordFreq: new Map(), uniqueWords: new Set(), textLength: T1.length } as any;
    syntaxPreferenceModule.execute(T1, ctx);
  });
  it("modDepth", () => {
    const ctx = { sentences: T1.split("."), words: T1.split(/\s+/), sentenceLengths: [5, 5, 5], wordFreq: new Map(), uniqueWords: new Set(), textLength: T1.length } as any;
    depthModule.execute(T1, ctx);
  });
  it("analyzeText empty", () => {
    analyzeText("");
  });
  it("analyzeText single", () => {
    analyzeText("Hi.");
  });
  it("forensics", () => { runForensics(T1); });
  it("hmm", () => { smoothWithHMM([]); });
  it("styleDistance", () => { compareTexts("abc", "The quick brown fox jumps over the lazy dog. Machine learning models require large datasets. Training takes hours."); });
  it("domainTemplates", () => { detectDomain(T1); });
  it("knowledgeEvolution", () => { captureKnowledgeSnapshot("test"); computeEvolutionSummary([]); });
  it("forensicsEngines", () => { const r = analyzeText(T1); buildEvidenceGraph(r); runDetectionSimulation(r); });
  it("fixEngine", () => { generateFixes(analyzeText(T1)); });
  it("ruleEditor", () => { getMetricOptions(); getSeverityOptions(); });
  it("featureExtractor", () => { extractFeatures(T1, []); });
});
