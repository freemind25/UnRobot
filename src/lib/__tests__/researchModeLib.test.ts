import { describe, it, expect, beforeEach } from "vitest";

import { setResearchMode, isResearchModeActive, getResearchWeights } from "@/lib/researchMode";

describe("researchMode (lib)", () => {
  beforeEach(() => localStorage.clear());

  it("toggles research mode and exposes its weights", () => {
    setResearchMode(true);
    expect(isResearchModeActive()).toBe(true);
    expect(getResearchWeights()).not.toBeNull();

    setResearchMode(false);
    expect(isResearchModeActive()).toBe(false);
    expect(getResearchWeights()).toBeNull();
  });
});
