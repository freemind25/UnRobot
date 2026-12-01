import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../knowledgeEvolution", async () => {
  const actual = await vi.importActual<typeof import("../knowledgeEvolution")>("../knowledgeEvolution");
  return {
    ...actual,
    captureKnowledgeSnapshot: vi.fn(() => {
      throw "not-an-error";
    }),
  };
});

import { useKnowledgeEvolutionStore } from "../knowledgeEvolutionStore";

describe("knowledgeEvolutionStore — branche non-Error", () => {
  beforeEach(() => {
    useKnowledgeEvolutionStore.getState().reset();
  });

  it("utilise le message par défaut pour une valeur non-Error", () => {
    useKnowledgeEvolutionStore.getState().captureSnapshot("x");
    const { error } = useKnowledgeEvolutionStore.getState();
    expect(error).toBe("Erreur lors de la capture du snapshot");
  });
});
