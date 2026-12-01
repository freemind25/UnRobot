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
    render(<AnalysisRadarChart analysis={baseResult} />);
    expect(screen.getByText("Profil radar")).toBeInTheDocument();
  });

  it("renders humanization variant title", () => {
    render(<AnalysisRadarChart analysis={baseResult} variant="humanization" />);
    expect(screen.getByText("Profil humanisation")).toBeInTheDocument();
  });

  it.each([
    [10, "text-success"],
    [50, "text-warning"],
    [80, "text-destructive"],
  ])("shows %s%% average with %s severity", (score, cls) => {
    const r = { ...baseResult };
    for (const k of [
      "burstinessScore",
      "transitionScore",
      "voiceScore",
      "vocabularyScore",
      "structureScore",
      "styleScore",
      "sucksScore",
    ]) (r as any)[k] = score;
    render(<AnalysisRadarChart analysis={r as any} />);
    expect(screen.getByText(new RegExp(`${score}%`))).toHaveClass(cls);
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
