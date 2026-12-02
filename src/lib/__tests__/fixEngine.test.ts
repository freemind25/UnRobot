import { describe, it, expect } from "vitest";
import { generateFixes } from "../fixEngine";
import type { AIAnalysisResult } from "../textAnalysis";
import type { ForensicsResult } from "../forensicsEngine";
import type { ForensicIndicator } from "../knowledge/types";

function makeResult(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    score: 70,
    details: [],
    forensics: null,
    forensicsScore: 0,
    ...overrides,
  } as any;
}

function makeDetail(category: string, severity: "low" | "medium" | "high" = "medium", issue = `issue-${category}`, suggestions?: string[]) {
  return { category, severity, issue, suggestions } as any;
}

function makeIndicator(id: string, label: string, value: number): ForensicIndicator {
  return {
    id,
    category: "rhythm",
    label,
    value,
    threshold: 50,
    description: "desc",
  };
}

function makeForensics(triggered: ForensicIndicator[]): ForensicsResult {
  return {
    score: 0,
    threshold: 50,
    indicators: triggered,
    triggered,
    triggeredCount: triggered.length,
  };
}

describe("generateFixes", () => {
  it("returns empty fixes for empty details and no forensics", () => {
    const res = generateFixes(makeResult({ score: 42 }));
    expect(res.fixes).toEqual([]);
    expect(res.totalIssues).toBe(0);
    expect(res.currentScore).toBe(42);
    expect(res.estimatedScoreAfter).toBe(42);
  });

  it("generates a fix for a known category", () => {
    const res = generateFixes(
      makeResult({
        score: 80,
        details: [makeDetail("Burstiness", "high", "burst issue")],
      })
    );
    expect(res.fixes).toHaveLength(1);
    const fix = res.fixes[0];
    expect(fix.category).toBe("Burstiness");
    expect(fix.problem).toBe("burst issue");
    expect(fix.priority).toBe(1);
    expect(fix.estimatedImpact).toBe("high");
    expect(fix.humanizerRuleType).toBeUndefined();
    expect(fix.suggestions.length).toBeGreaterThan(0);
    expect(fix.examples?.length).toBe(1);
    expect(res.totalIssues).toBe(1);
    // high impact => 8 reduction
    expect(res.estimatedScoreAfter).toBe(72);
  });

  it("skips unknown categories", () => {
    const res = generateFixes(
      makeResult({
        details: [makeDetail("NonExistentCategory", "low")],
      })
    );
    expect(res.fixes).toHaveLength(0);
    // totalIssues still counts details
    expect(res.totalIssues).toBe(1);
  });

  it("deduplicates by category keeping highest severity", () => {
    const res = generateFixes(
      makeResult({
        details: [
          makeDetail("Transitions", "low", "low issue"),
          makeDetail("Transitions", "high", "high issue"),
        ],
      })
    );
    expect(res.fixes).toHaveLength(1);
    expect(res.fixes[0].problem).toBe("high issue");
    expect(res.fixes[0].estimatedImpact).toBe("high"); // template impact high->high
  });

  it("combines and dedupes suggestions from template and detail", () => {
    const shared = "shared suggestion";
    const res = generateFixes(
      makeResult({
        details: [makeDetail("Vocabulaire", "medium", "v", [shared, "detail-only"])],
      })
    );
    const fix = res.fixes[0];
    // template suggestions do not contain shared, detail adds shared + detail-only
    expect(fix.suggestions).toContain("detail-only");
    expect(fix.suggestions).toContain(shared);
    // no duplicate
    const count = fix.suggestions.filter((s) => s === shared).length;
    expect(count).toBe(1);
  });

  it("assigns incremental priorities across categories", () => {
    const res = generateFixes(
      makeResult({
        details: [makeDetail("Burstiness", "low"), makeDetail("Vocabulaire", "low")],
      })
    );
    expect(res.fixes.map((f) => f.priority)).toEqual([1, 2]);
  });

  it("sets humanizerRuleType for categories that define it", () => {
    const res = generateFixes(
      makeResult({
        details: [makeDetail("Voix passive", "medium")],
      })
    );
    expect(res.fixes[0].humanizerRuleType).toBe("passive");
  });

  it("adds forensics triggered indicators as extra fixes", () => {
    const ind = makeIndicator("punctuationUniformity", "Punct label", 90);
    const res = generateFixes(
      makeResult({
        score: 60,
        details: [],
        forensics: makeForensics([ind]),
      })
    );
    expect(res.fixes).toHaveLength(1);
    const fix = res.fixes[0];
    expect(fix.detailId).toBe("forensics-punctuationUniformity");
    expect(fix.category).toBe("rhythm");
    expect(fix.problem).toBe("Punct label");
    expect(fix.suggestions).toContain(
      "Ajoutez des points d'exclamation ou des points-virgules pour varier la ponctuation."
    );
    expect(fix.estimatedImpact).toBe("high"); // value >= 80
    // totalIssues: details 0 + triggeredCount 1
    expect(res.totalIssues).toBe(1);
  });

  it("uses medium impact and default suggestion for unknown forensic id with low value", () => {
    const ind = makeIndicator("unknownIndicator", "Unknown label", 60);
    const res = generateFixes(
      makeResult({
        score: 50,
        forensics: makeForensics([ind]),
      })
    );
    const fix = res.fixes[0];
    expect(fix.estimatedImpact).toBe("medium");
    expect(fix.suggestions).toEqual(["Révisez cette section pour plus de naturalité."]);
  });

  it("deduplicates forensic indicator whose label already seen as category", () => {
    // "Burstiness" as a category detail adds seen "Burstiness"; a forensic with same label skipped
    const ind = makeIndicator("punctuationUniformity", "Burstiness", 90);
    const res = generateFixes(
      makeResult({
        details: [makeDetail("Burstiness", "low")],
        forensics: makeForensics([ind]),
      })
    );
    // only the category fix remains
    expect(res.fixes).toHaveLength(1);
    expect(res.fixes[0].category).toBe("Burstiness");
  });

  it("clamps estimatedScoreAfter to 0", () => {
    const res = generateFixes(
      makeResult({
        score: 5,
        details: [makeDetail("Burstiness", "high")], // 8 reduction
      })
    );
    expect(res.estimatedScoreAfter).toBe(0);
  });

  it("accumulates forensic reduction (6 for >=80, 3 otherwise)", () => {
    const res = generateFixes(
      makeResult({
        score: 100,
        forensics: makeForensics([
          makeIndicator("punctuationUniformity", "A", 80),
          makeIndicator("wordLengthVariance", "B", 70),
        ]),
      })
    );
    // 6 + 3 = 9
    expect(res.estimatedScoreAfter).toBe(91);
  });

  it("includes explanation from template for known category", () => {
    const res = generateFixes(makeResult({ details: [makeDetail("Perfection", "low")] }));
    expect(res.fixes[0].explanation).toContain("imperfection");
  });

  it("forensics null is handled", () => {
    const res = generateFixes(makeResult({ details: [makeDetail("Loi de Zipf", "low")], forensics: null }));
    expect(res.fixes).toHaveLength(1);
  });
});