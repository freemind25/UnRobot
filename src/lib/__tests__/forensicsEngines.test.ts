import { describe, it, expect } from "vitest";
import type { AnalysisDetail, AIAnalysisResult } from "../textAnalysis";
import type { SentenceTimelineEntry } from "../forensicsV2";
import {
  buildSentenceTimeline,
  buildEvidenceGraph,
  runDetectionSimulation,
  buildHumanizationHeatmap,
} from "../forensicsEngines";

function makeResult(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    burstinessScore: 0,
    entropyScore: 0,
    compressionRatioScore: 0,
    perfectionScore: 0,
    styleScore: 0,
    depthScore: 0,
    transitionScore: 0,
    paragraphBalanceScore: 0,
    structureScore: 0,
    vocabularyScore: 0,
    semanticRepetitionScore: 0,
    paraphraseScore: 0,
    details: [],
    ...overrides,
  } as AIAnalysisResult;
}

function detail(overrides: Partial<AnalysisDetail> = {}): AnalysisDetail {
  return {
    metricId: "m1",
    category: "cat",
    issue: "issue",
    severity: "medium",
    confidence: 0.8,
    ...overrides,
  };
}

describe("forensicsEngines", () => {
  describe("buildSentenceTimeline", () => {
    const text = "Première phrase. Deuxième phrase. Troisième phrase.";
    const secondStart = text.indexOf("Deuxième phrase");
    const secondEnd = secondStart + "Deuxième phrase".length;

    it("returns no entries for empty text", () => {
      expect(buildSentenceTimeline("", makeResult())).toEqual([]);
    });

    it("scores each sentence from overlapping details", () => {
      const result = makeResult({
        details: [
          detail({ location: JSON.stringify({ start: secondStart, end: secondEnd }) }),
          detail({ sentenceId: 2 }),
          detail({ examples: ["troisième phrase"] }),
          detail({ issue: "" }),
        ],
      });

      const timeline = buildSentenceTimeline(text, result);

      expect(timeline.map(e => e.text)).toEqual(["Première phrase", "Deuxième phrase", "Troisième phrase"]);
      expect(timeline.map(e => e.patternCount)).toEqual([0, 1, 2]);
      expect(timeline.map(e => e.aiScore)).toEqual([0, 80, 80]);
      expect(timeline.map(e => e.status)).toEqual(["clean", "flagged", "flagged"]);
      expect(timeline[1].startOffset).toBe(secondStart);
      expect(timeline[1].endOffset).toBe(secondEnd);
      expect(timeline[1].wordCount).toBe(2);
      expect(timeline[1].details).toHaveLength(1);
    });

    it("ignores a detail whose location is not valid JSON", () => {
      const timeline = buildSentenceTimeline("Une phrase seule.", makeResult({
        details: [detail({ location: "{not json" })],
      }));

      expect(timeline[0].patternCount).toBe(0);
    });

    it("treats a detail without confidence as zero", () => {
      const timeline = buildSentenceTimeline("Une phrase incertaine.", makeResult({
        details: [detail({ sentenceId: 0, confidence: undefined })],
      }));

      expect(timeline[0].aiScore).toBe(0);
      expect(timeline[0].status).toBe("clean");
    });

    it("maps confidence to suspicious and clean statuses", () => {
      const suspicious = buildSentenceTimeline("Une phrase moyenne.", makeResult({
        details: [detail({ sentenceId: 0, confidence: 0.5 })],
      }));
      const clean = buildSentenceTimeline("Une phrase sans risque.", makeResult({
        details: [detail({ sentenceId: 0, confidence: 0.2 })],
      }));

      expect(suspicious[0].status).toBe("suspicious");
      expect(suspicious[0].aiScore).toBe(50);
      expect(clean[0].status).toBe("clean");
      expect(clean[0].aiScore).toBe(20);
    });
  });

  describe("buildEvidenceGraph", () => {
    it("builds one node per metric and correlates shared sentences", () => {
      const graph = buildEvidenceGraph(makeResult({
        details: [
          detail({ metricId: "a", category: "Alpha", sentenceId: 0, confidence: 0.9, impact: "high" }),
          detail({ metricId: "b", category: "Beta", sentenceId: 0, confidence: 0.4, impact: "medium" }),
          detail({ metricId: "b", category: "Beta", sentenceId: 1, confidence: 0.4, impact: "low" }),
          detail({ issue: "" }),
        ],
      }));

      expect(graph.nodes).toHaveLength(2);
      expect(graph.nodes[0]).toMatchObject({
        id: "metric-a", label: "Alpha", metricId: "a", score: 0.9, severity: "high", sentenceIds: [0],
      });
      expect(graph.nodes[1].severity).toBe("medium");
      expect(graph.edges).toEqual([{ source: "metric-a", target: "metric-b", weight: 0.3, type: "correlates" }]);
    });

    it("labels details without a metric as unknown", () => {
      const graph = buildEvidenceGraph(makeResult({
        details: [detail({ metricId: undefined, sentenceId: undefined, impact: "low" })],
      }));

      expect(graph.nodes[0]).toMatchObject({ id: "metric-unknown", severity: "low", sentenceIds: [] });
      expect(graph.edges).toEqual([]);
    });

    it("returns an empty graph when nothing is triggered", () => {
      expect(buildEvidenceGraph(makeResult())).toEqual({ nodes: [], edges: [] });
    });
  });

  describe("runDetectionSimulation", () => {
    it("returns the four axes in natural state for a clean result", () => {
      const simulation = runDetectionSimulation(makeResult());

      expect(simulation.axes.map(a => a.id)).toEqual(["statistical", "style", "rhythm", "lexical"]);
      for (const axis of simulation.axes) {
        expect(axis.assessment).toBe("natural");
        expect(axis.observations).toHaveLength(1);
        expect(axis.observations[0].severity).toBe("info");
      }
    });

    it("raises alerts and warnings on anomalous scores", () => {
      const simulation = runDetectionSimulation(makeResult({
        burstinessScore: 80,
        entropyScore: 60,
        compressionRatioScore: 60,
        perfectionScore: 60,
        styleScore: 60,
        depthScore: 60,
        transitionScore: 80,
        paragraphBalanceScore: 60,
        structureScore: 60,
        vocabularyScore: 60,
        semanticRepetitionScore: 60,
        paraphraseScore: 60,
      }));

      const byId = Object.fromEntries(simulation.axes.map(a => [a.id, a]));
      expect(byId.statistical.assessment).toBe("suspicious");
      expect(byId.statistical.observations.map(o => o.severity)).toEqual(["alert", "warning", "info"]);
      expect(byId.style.assessment).toBe("ambiguous");
      expect(byId.rhythm.assessment).toBe("suspicious");
      expect(byId.lexical.assessment).toBe("suspicious");
      expect(byId.lexical.observations).toHaveLength(3);
    });

    it("only warns at the lower thresholds", () => {
      const simulation = runDetectionSimulation(makeResult({ burstinessScore: 60, transitionScore: 60 }));
      const byId = Object.fromEntries(simulation.axes.map(a => [a.id, a]));

      expect(byId.statistical.observations[0].severity).toBe("warning");
      expect(byId.rhythm.observations[0].severity).toBe("warning");
      expect(byId.statistical.assessment).toBe("ambiguous");
    });
  });

  describe("buildHumanizationHeatmap", () => {
    const entry = (overrides: Partial<SentenceTimelineEntry> = {}): SentenceTimelineEntry => ({
      sentenceId: 0,
      text: "s",
      aiScore: 60,
      startOffset: 0,
      endOffset: 1,
      wordCount: 1,
      patternCount: 2,
      details: [detail({ category: "cat-a" }), detail({ category: "cat-b" })],
      status: "suspicious",
      ...overrides,
    });

    it("inverts the AI score and averages the levels", () => {
      const heatmap = buildHumanizationHeatmap([
        entry({ sentenceId: 0, aiScore: 60 }),
        entry({ sentenceId: 1, aiScore: 20, patternCount: 0, details: [] }),
      ]);

      expect(heatmap.entries[0]).toMatchObject({
        sentenceId: 0, humanizationLevel: 40, transformationCount: 2, transformationTypes: ["cat-a", "cat-b"],
      });
      expect(heatmap.entries[1].humanizationLevel).toBe(80);
      expect(heatmap.averageLevel).toBe(60);
      expect(heatmap.colorScale).toEqual({ min: 0, max: 100 });
    });

    it("defaults to a full level for an empty timeline", () => {
      expect(buildHumanizationHeatmap([])).toEqual({
        entries: [],
        averageLevel: 100,
        colorScale: { min: 0, max: 100 },
      });
    });
  });
});
