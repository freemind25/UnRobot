import { describe, it, expect, beforeEach, vi } from "vitest";

let throwMode: "none" | "error" | "string" = "none";

vi.mock("../knowledgeEvolution", async () => {
  const actual = await vi.importActual<typeof import("../knowledgeEvolution")>("../knowledgeEvolution");
  return {
    ...actual,
    captureKnowledgeSnapshot: vi.fn((version: string) => {
      if (throwMode === "error") throw new Error("boom");
      if (throwMode === "string") throw "not-an-error";
      return actual.captureKnowledgeSnapshot(version);
    }),
  };
});

import { useKnowledgeEvolutionStore } from "../knowledgeEvolutionStore";

describe("knowledgeEvolutionStore — branches d'erreur", () => {
  beforeEach(() => {
    throwMode = "none";
    useKnowledgeEvolutionStore.getState().reset();
  });

  it("captureSnapshot renseigne error quand la capture lance une Error", () => {
    throwMode = "error";
    useKnowledgeEvolutionStore.getState().captureSnapshot("x");
    const { error, hasData, evolutionPoints } = useKnowledgeEvolutionStore.getState();
    expect(error).toBe("boom");
    expect(hasData).toBe(false);
    expect(evolutionPoints).toHaveLength(0);
  });

  it("utilise le message par défaut pour une valeur non-Error", () => {
    throwMode = "string";
    useKnowledgeEvolutionStore.getState().captureSnapshot("x");
    const { error } = useKnowledgeEvolutionStore.getState();
    expect(error).toBe("Erreur lors de la capture du snapshot");
  });
});
