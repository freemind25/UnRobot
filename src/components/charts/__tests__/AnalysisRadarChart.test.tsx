import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { analyzeText } from "@/lib/textAnalysis";
import { AnalysisRadarChart } from "../AnalysisRadarChart";

const baseText =
  "Ceci est un texte de test suffisamment long pour permettre une analyse complete par le moteur UnRobot. Il contient plusieurs phrases avec des structures variees et un vocabulaire riche.";
const baseResult = analyzeText(baseText);

describe("AnalysisRadarChart", () => {
  it("renders main variant with radar profile title", () => {
    const { container } = render(<AnalysisRadarChart analysis={baseResult} />);
    expect(screen.getByText("Profil radar")).toBeInTheDocument();
    expect(container).toBeTruthy();
  });

  it("renders humanization variant title", () => {
    render(<AnalysisRadarChart analysis={baseResult} variant="humanization" />);
    expect(screen.getByText("Profil humanisation")).toBeInTheDocument();
  });

  it("shows average score with success severity for low scores", () => {
    const r = { ...baseResult };
    // force all main scores low
    r.burstinessScore = 10;
    r.transitionScore = 10;
    r.voiceScore = 10;
    r.vocabularyScore = 10;
    r.structureScore = 10;
    r.styleScore = 10;
    r.sucksScore = 10;
    render(<AnalysisRadarChart analysis={r as any} />);
    // avg = 10 -> success class
    const avg = screen.getByText(/10%/);
    expect(avg).toHaveClass("text-success");
  });

  it("shows warning severity for mid average score", () => {
    const r = { ...baseResult };
    r.burstinessScore = 50;
    r.transitionScore = 50;
    r.voiceScore = 50;
    r.vocabularyScore = 50;
    r.structureScore = 50;
    r.styleScore = 50;
    r.sucksScore = 50;
    render(<AnalysisRadarChart analysis={r as any} />);
    const avg = screen.getByText(/50%/);
    expect(avg).toHaveClass("text-warning");
  });

  it("shows destructive severity for high average score", () => {
    const r = { ...baseResult };
    r.burstinessScore = 80;
    r.transitionScore = 80;
    r.voiceScore = 80;
    r.vocabularyScore = 80;
    r.structureScore = 80;
    r.styleScore = 80;
    r.sucksScore = 80;
    render(<AnalysisRadarChart analysis={r as any} />);
    const avg = screen.getByText(/80%/);
    expect(avg).toHaveClass("text-destructive");
  });

  it("applies className to wrapper", () => {
    const { container } = render(
      <AnalysisRadarChart analysis={baseResult} className="my-radar" />,
    );
    expect(container.firstChild).toHaveClass("my-radar");
  });

  it("renders humanization variant data when humanizationDetection present", () => {
    const r = { ...baseResult };
    if (!r.humanizationDetection) {
      r.humanizationDetection = {
        humanizationProbability: 0.5,
        syntacticVariationScore: 10,
        lexicalDiversityScore: 20,
        sentenceRhythmScore: 30,
        paragraphVarianceScore: 40,
        aiPhraseDensity: 50,
        connectorOveruseScore: 60,
        toneVariationScore: 70,
        personalMarkerScore: 80,
      } as any;
    }
    render(<AnalysisRadarChart analysis={r as any} variant="humanization" />);
    expect(screen.getByText("Profil humanisation")).toBeInTheDocument();
  });
});
