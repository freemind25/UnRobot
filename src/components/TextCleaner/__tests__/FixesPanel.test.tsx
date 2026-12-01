import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";

const { generateFixesMock } = vi.hoisted(() => ({ generateFixesMock: vi.fn() }));

vi.mock("@/lib/fixEngine", () => ({
  generateFixes: generateFixesMock,
}));

import React from "react";
import { FixesPanel } from "../FixesPanel";
import type { AIAnalysisResult } from "@/hooks/useAIDetector";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const makeResult = (score = 70): AIAnalysisResult =>
  ({ score, details: [], forensics: null } as unknown as AIAnalysisResult);

const fixEngineResult = {
  fixes: [
    {
      detailId: "Transitions-high",
      category: "Transitions",
      priority: 1,
      problem: "Trop de connecteurs",
      explanation: "Explication transitions",
      suggestions: ["Sugg 1", "Sugg 2"],
      examples: [{ before: "avant T", after: "après T" }],
      estimatedImpact: "high",
      humanizerRuleType: "connecteur",
    },
    {
      detailId: "Perfection-low",
      category: "Perfection",
      priority: 2,
      problem: "Style trop lisse",
      explanation: "Explication perfection",
      suggestions: ["Sugg P"],
      examples: undefined,
      estimatedImpact: "low",
    },
  ],
  totalIssues: 3,
  currentScore: 70,
  estimatedScoreAfter: 62,
};

describe("FixesPanel", () => {
  beforeEach(() => {
    generateFixesMock.mockReset().mockReturnValue(fixEngineResult);
  });

  it("returns null when result is null", () => {
    const { container } = wrap(<FixesPanel result={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("returns null when score is 0", () => {
    const { container } = wrap(<FixesPanel result={makeResult(0)} />);
    expect(container.firstChild).toBeNull();
  });

  it("returns null when generateFixes returns no fixes", () => {
    generateFixesMock.mockReturnValue({ fixes: [], totalIssues: 0, currentScore: 70, estimatedScoreAfter: 70 });
    const { container } = wrap(<FixesPanel result={makeResult(70)} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders panel with fixes, counts, score estimate", () => {
    wrap(<FixesPanel result={makeResult(70)} />);
    expect(screen.getByText("Suggestions de correction")).toBeInTheDocument();
    expect(screen.getByText(/3 problèmes · 2 suggestions/)).toBeInTheDocument();
    expect(screen.getByText("IA actuel")).toBeInTheDocument();
    expect(screen.getByText("Estimé après fixes")).toBeInTheDocument();
    expect(screen.getByText(/points gagnés/)).toBeInTheDocument();
  });

  it("renders fix card with problem, explanation, suggestions, examples, humanizerRuleType", () => {
    wrap(<FixesPanel result={makeResult(70)} />);
    expect(screen.getByText("Trop de connecteurs")).toBeInTheDocument();
    expect(screen.getByText("Explication transitions")).toBeInTheDocument();
    expect(screen.getByText("Sugg 1")).toBeInTheDocument();
    expect(screen.getByText("Sugg 2")).toBeInTheDocument();
    expect(screen.getByText("avant")).toBeInTheDocument();
    expect(screen.getByText("après")).toBeInTheDocument();
    expect(screen.getByText("avant T")).toBeInTheDocument();
    expect(screen.getByText("après T")).toBeInTheDocument();
    expect(screen.getByText("connecteur")).toBeInTheDocument();
  });

  it("renders fix without examples branch", () => {
    wrap(<FixesPanel result={makeResult(70)} />);
    expect(screen.getByText("Style trop lisse")).toBeInTheDocument();
    expect(screen.getByText("Explication perfection")).toBeInTheDocument();
    expect(screen.getByText("Sugg P")).toBeInTheDocument();
  });

  it("toggles expand all (undefined -> true -> false -> undefined)", async () => {
    const user = userEvent.setup();
    wrap(<FixesPanel result={makeResult(70)} />);
    const btn = screen.getByRole("button", { name: /Ouvrir tout|Rédire tout/ });
    // initial label "Ouvrir tout"
    expect(screen.getByText("Ouvrir tout")).toBeInTheDocument();
    await user.click(btn);
    // after first click -> true -> "Réduire tout"
    expect(screen.getByText("Réduire tout")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Réduire tout|Ouvrir tout/ }));
    expect(screen.getByText("Ouvrir tout")).toBeInTheDocument();
  });

  it("toggles individual fix card open/closed", async () => {
    const user = userEvent.setup();
    wrap(<FixesPanel result={makeResult(70)} />);
    const cardBtn = document.querySelector("button[aria-expanded]") as HTMLElement;
    const initial = cardBtn.getAttribute("aria-expanded");
    await user.click(cardBtn);
    expect(cardBtn.getAttribute("aria-expanded")).not.toBe(initial);
  });

  it("calls generateFixes with result", () => {
    wrap(<FixesPanel result={makeResult(70)} />);
    expect(generateFixesMock).toHaveBeenCalled();
  });
});
