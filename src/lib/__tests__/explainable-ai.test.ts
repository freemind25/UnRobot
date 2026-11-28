import { describe, it, expect } from "vitest";
import { analyzeText } from "../textAnalysis";

const AI_TEXT =
  "In today's fast-paced world, AI isn't just about automation - it's about transformation. Many people think that leveraging these tools might help optimize engagement metrics. Let that sink in. The secret? It's not just about technology, it's about people. It is important to note that these developments highlight several key aspects worth considering. In addition, it is essential to recognize the significance of this approach. Furthermore, this perspective underscores the importance of understanding the broader context.";

const HUMAN_TEXT =
  "J'ai pas trop aimé le film hier. La fin était nulle, franchement. Enfin bon, c'est juste mon avis hein. Mon frère l'a adoré par contre, il a les goûts qui changent. Bref, on est allés bouffer après au kebab du coin, vous savez celui près de la gare ?";

describe("Phase 4 — Explainable AI fields", () => {
  const result = analyzeText(AI_TEXT);
  const triggered = result.details;

  it("every triggered detail has confidence > 0", () => {
    expect(triggered.length).toBeGreaterThan(0);
    for (const d of triggered) {
      expect(d.confidence, `Missing confidence for: ${d.category}`).toBeDefined();
      expect(d.confidence!, `Confidence should be > 0 for: ${d.category}`).toBeGreaterThan(0);
    }
  });

  it("every triggered detail has an explanation", () => {
    for (const d of triggered) {
      expect(d.explanation, `Missing explanation for: ${d.category}`).toBeDefined();
      expect(d.explanation!.length, `Explanation too short for: ${d.category}`).toBeGreaterThan(10);
    }
  });

  it("every triggered detail with severity 'high' has impact 'high'", () => {
    for (const d of triggered) {
      if (d.severity === "high") {
        expect(d.impact, `High-severity detail "${d.category}" missing impact`).toBe("high");
      }
    }
  });

  it("every triggered detail has a recommendation", () => {
    for (const d of triggered) {
      expect(d.recommendation, `Missing recommendation for: ${d.category}`).toBeDefined();
      expect(d.recommendation!.length, `Recommendation too short for: ${d.category}`).toBeGreaterThan(5);
    }
  });

  it("human text produces fewer details than AI text", () => {
    const humanResult = analyzeText(HUMAN_TEXT);
    expect(humanResult.details.length).toBeLessThan(triggered.length);
  });
});
