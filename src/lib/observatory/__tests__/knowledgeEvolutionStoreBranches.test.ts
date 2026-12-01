import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../knowledgeEvolution", async () => {
  const actual = await vi.importActual<typeof import("../knowledgeEvolution")>("../knowledgeEvolution");
  return {
    ...actual,
    captureKnowledgeSnapshot: vi.fn(() => {
      throw new Error("boom");
    }),
  };
});

import { useKnowledgeEvolutionStore } from "../knowledgeEvolutionStore";

describe("knowledgeEvolutionStore — branches d'erreur", () => {
  beforeEach(() => {
    useKnowledgeEvolutionStore.getState().reset();
  });

  it("captureSnapshot renseigne error quand la capture lance une Error", () => {
    useKnowledgeEvolutionStore.getState().captureSnapshot("x");
    const { error, hasData, evolutionPoints } = useKnowledgeEvolutionStore.getState();
    expect(error).toBe("boom");
    expect(hasData).toBe(false);
    expect(evolutionPoints).toHaveLength(0);
  });
});
