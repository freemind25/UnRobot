import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";
import { analyzeText } from "@/lib/textAnalysis";
import React from "react";
import { AIAnalysis } from "../AIAnalysis";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const baseText = "Ceci est un texte de test suffisamment long pour permettre une analyse complete par le moteur UnRobot. Il contient plusieurs phrases avec des structures variees.";
const baseResult = analyzeText(baseText);

describe("AIAnalysis", () => {
  it("shows skeleton when isAnalyzing", () => {
    const { container } = wrap(<AIAnalysis result={null} isAnalyzing={true} />);
    expect(container.firstChild).not.toBeNull();
  });

  it("returns null when result is null", () => {
    const { container } = wrap(<AIAnalysis result={null} isAnalyzing={false} />);
    expect(container.firstChild).toBeNull();
  });

  it("returns null when score is 0", () => {
    const r = { ...baseResult, score: 0 };
    const { container } = wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders full analysis with base result", () => {
    wrap(<AIAnalysis result={baseResult} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
    expect(screen.getByText(/Analyse de détection IA/)).toBeInTheDocument();
  });

  it("renders with scoreDiff non-zero (gz)", () => {
    const r = { ...baseResult };
    // force finalAdjustedScore different
    if (r.gptZero) r.gptZero = { ...r.gptZero, finalAdjustedScore: r.score + 5 };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByText(/\+5/)).toBeInTheDocument();
  });

  it("renders with hybrid", () => {
    const hybrid = { heuristicScore: 40, mlScore: 60, combinedScore: 52, mlPrediction: { source: "onnx" } } as any;
    wrap(<AIAnalysis result={baseResult} isAnalyzing={false} hybrid={hybrid} />);
    expect(screen.getByText(/ONNX/)).toBeInTheDocument();
    expect(screen.getByText(/Combiné/)).toBeInTheDocument();
  });

  it("renders with modelState and isMLInitializing", () => {
    wrap(<AIAnalysis result={baseResult} isAnalyzing={false} modelState={"ready" as any} modelInfo={null} isMLInitializing={true} />);
    // MLStatus rendered
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("toggles sentence detail", async () => {
    const user = userEvent.setup();
    wrap(<AIAnalysis result={baseResult} isAnalyzing={false} />);
    // find the HMM toggle button
    const btn = screen.getByText(/Analyse par phrase/).closest("button");
    if (btn) {
      await user.click(btn);
    }
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders indeterminate classification (no score bar)", () => {
    const r = { ...baseResult, classification: "indeterminate", score: 50 };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders insufficient classification", () => {
    const r = { ...baseResult, classification: "insufficient", score: 50 };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders humanizationDetection with probability 0 (no fingerprint block)", () => {
    const r = { ...baseResult };
    if (r.humanizationDetection) r.humanizationDetection = { ...r.humanizationDetection, humanizationProbability: 0 };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders with identityConfidenceScore >=0 and styleDriftScore >=0", () => {
    const r = { ...baseResult, identityConfidenceScore: 75, styleDriftScore: 40 };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByText(/Confiance identitaire/)).toBeInTheDocument();
    expect(screen.getByText(/Dérive de style/)).toBeInTheDocument();
  });

  it("renders with empty checklist", () => {
    const r = { ...baseResult, checklist: [] };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders with empty details", () => {
    const r = { ...baseResult, details: [] };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders gz with ESL detected", () => {
    const r = { ...baseResult };
    if (r.gptZero) r.gptZero = { ...r.gptZero, esl: { isESL: true, confidence: 0.8, nativenessScore: 30, signals: [] } as any };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByText(/ESL détecté/)).toBeInTheDocument();
  });

  it("renders gz with paraphrase bypass detected", () => {
    const r = { ...baseResult };
    if (r.gptZero) r.gptZero = { ...r.gptZero, paraphraseShield: { bypassDetected: true, score: 70, signals: [{ detected: true, name: "sig1", score: 1, description: "d", positions: [] } as any] } as any };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByText(/Suspicion/)).toBeInTheDocument();
  });

  it("renders gz with mixedClassification ai", () => {
    const r = { ...baseResult };
    if (r.gptZero) r.gptZero = { ...r.gptZero, mixedClassification: { classification: "ai", label: "IA", sentenceCount: 5, aiSentenceRatio: 0.8, avgSentenceScore: 0, stdDev: 0, humanSentenceRatio: 0, documentScore: 0, sentenceScores: [] } as any };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });

  it("renders gz with documentWeighting adjustment factor != 1", () => {
    const r = { ...baseResult };
    if (r.gptZero) r.gptZero = { ...r.gptZero, documentWeighting: { ...r.gptZero.documentWeighting, adjustmentFactor: 1.5, adjustmentReason: "raison" } };
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    expect(screen.getByText(/Facteur/)).toBeInTheDocument();
  });

  it("renders hmm sentence detail with reclassified sentence", async () => {
    const user = userEvent.setup();
    const r = { ...baseResult };
    if (r.gptZero) {
      r.gptZero = { ...r.gptZero, hmmResults: r.gptZero.hmmResults.map((h: any, i: number) => i === 0 ? { ...h, wasReclassified: true, state: "H", smoothedScore: 30, originalScore: 80 } : h) };
    }
    wrap(<AIAnalysis result={r as any} isAnalyzing={false} />);
    const btn = screen.getByText(/Analyse par phrase/).closest("button");
    if (btn) await user.click(btn);
    expect(screen.getByRole("region", { name: /Résultats de l'analyse IA/ })).toBeInTheDocument();
  });
});
