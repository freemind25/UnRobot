import { describe, it, expect } from "vitest";
import { buildTransformationReplay } from "../transformationReplayEngine";
import type { ChangeLog } from "../humanizer";

function makeLog(type: string, i = 0): ChangeLog {
  return {
    type,
    original: `orig-${i}`,
    replacement: `repl-${i}`,
    reason: `reason-${i}`,
  };
}

describe("buildTransformationReplay", () => {
  it("returns empty steps for empty changeLog", () => {
    const res = buildTransformationReplay("orig", "final", [], 10, 5);
    expect(res.steps).toEqual([]);
    expect(res.scoreAfterEachStep).toEqual([]);
    expect(res.originalScore).toBe(10);
    expect(res.finalScore).toBe(5);
  });

  it("samples every index when log has <= 10 entries", () => {
    const logs = Array.from({ length: 5 }, (_, i) => makeLog("pattern_removal", i));
    const res = buildTransformationReplay("o", "f", logs, 80, 20);
    expect(res.steps).toHaveLength(5);
    expect(res.scoreAfterEachStep).toHaveLength(5);
    expect(res.steps.map((s) => s.step)).toEqual([1, 2, 3, 4, 5]);
  });

  it("maps known types via TYPE_MAP", () => {
    const logs = [makeLog("connector_replacement", 0), makeLog("punctuation_change", 1)];
    const res = buildTransformationReplay("o", "f", logs, 50, 30);
    expect(res.steps[0].type).toBe("connector_replacement");
    expect(res.steps[1].type).toBe("punctuation_change");
    expect(res.steps[0].ruleId).toBe("connector_replacement");
    expect(res.steps[0].before).toBe("orig-0");
    expect(res.steps[0].after).toBe("repl-0");
    expect(res.steps[0].explanation).toBe("reason-0");
    expect(res.steps[0].status).toBe("accepted");
    expect(res.steps[0].expectedImpact).toBe("");
  });

  it("falls back to vocabulary_substitution for unknown type", () => {
    const logs = [makeLog("unknown_type", 0)];
    const res = buildTransformationReplay("o", "f", logs, 50, 30);
    expect(res.steps[0].type).toBe("vocabulary_substitution");
  });

  it("maps style_rewriting and personalization to vocabulary_substitution", () => {
    const logs = [makeLog("style_rewriting", 0), makeLog("personalization", 1)];
    const res = buildTransformationReplay("o", "f", logs, 50, 30);
    expect(res.steps[0].type).toBe("vocabulary_substitution");
    expect(res.steps[1].type).toBe("vocabulary_substitution");
  });

  it("interpolates scores linearly", () => {
    const logs = [makeLog("pattern_removal", 0), makeLog("pattern_removal", 1)];
    const res = buildTransformationReplay("o", "f", logs, 100, 0);
    // progress idx/(len-1): 0/1=0 -> 100; 1/1=1 -> 0
    expect(res.scoreAfterEachStep[0]).toBe(100);
    expect(res.scoreAfterEachStep[1]).toBe(0);
  });

  it("uses progress 1 when only one log entry", () => {
    const logs = [makeLog("pattern_removal", 0)];
    const res = buildTransformationReplay("o", "f", logs, 80, 40);
    expect(res.scoreAfterEachStep).toHaveLength(1);
    expect(res.scoreAfterEachStep[0]).toBe(40);
  });

  it("samples up to 10 steps for long logs and includes last", () => {
    const logs = Array.from({ length: 25 }, (_, i) => makeLog("pattern_removal", i));
    const res = buildTransformationReplay("o", "f", logs, 90, 10);
    // maxSteps=10, stepSize=floor(25/10)=2, indices 0,2,...,18 (10 steps), last 24 pushed
    expect(res.steps.length).toBe(11);
    expect(res.steps[res.steps.length - 1].before).toBe("orig-24");
  });

  it("does not duplicate last index when already included", () => {
    const logs = Array.from({ length: 10 }, (_, i) => makeLog("pattern_removal", i));
    const res = buildTransformationReplay("o", "f", logs, 90, 10);
    // all indices sampled, last is 9 already included -> no duplicate
    expect(res.steps.length).toBe(10);
  });
});
