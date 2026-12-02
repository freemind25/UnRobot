import { describe, it, expect } from "vitest";
import { getSeverityColor, getSeverityIconColor } from "../AIAnalysis";

describe("AIAnalysis severity helpers", () => {
  it("getSeverityColor covers all severities", () => {
    expect(getSeverityColor("low")).toContain("success");
    expect(getSeverityColor("medium")).toContain("warning");
    expect(getSeverityColor("high")).toContain("destructive");
  });

  it("getSeverityIconColor covers all severities", () => {
    expect(getSeverityIconColor("low")).toContain("success");
    expect(getSeverityIconColor("medium")).toContain("warning");
    expect(getSeverityIconColor("high")).toContain("destructive");
  });
});
