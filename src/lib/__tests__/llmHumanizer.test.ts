/**
 * llmHumanizer.test.ts — Tests unitaires pour l'humanisation LLM via OmniRoute.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── Mocks ──────────────────────────────────────────────────────────

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const mockAnalyzeText = vi.fn();
vi.mock("../textAnalysis", () => ({
  analyzeText: (...args: unknown[]) => mockAnalyzeText(...args),
}));

const mockQuickHeuristicScore = vi.fn();
vi.mock("../targetedHumanizer", () => ({
  quickHeuristicScore: (...args: unknown[]) => mockQuickHeuristicScore(...args),
}));

// Mock llmGateway
const mockChatCompletion = vi.fn();
const mockCheckStatus = vi.fn();
vi.mock("../llmGateway", () => ({
  getGateway: () => ({
    checkStatus: () => mockCheckStatus(),
    chatCompletion: (...args: unknown[]) => mockChatCompletion(...args),
    updateConfig: vi.fn(),
    getBaseUrl: () => "http://localhost:20128",
    getApiKey: () => "",
  }),
  checkOmniRoute: () => mockCheckStatus(),
  saveOmniRouteConfig: vi.fn(),
  loadOmniRouteConfig: vi.fn(() => ({})),
  resetGateway: vi.fn(),
}));

import {
  humanizeSentenceWithLLM,
  humanizeBatchWithLLM,
  isLLMAvailable,
  getOmniRouteStats,
} from "../llmHumanizer";

beforeEach(() => {
  mockFetch.mockReset();
  mockChatCompletion.mockReset();
  mockCheckStatus.mockReset();
  mockAnalyzeText.mockReset();
  mockQuickHeuristicScore.mockReset();

  // Defaults
  mockCheckStatus.mockResolvedValue({ available: true, modelCount: 100, latencyMs: 8 });
  mockQuickHeuristicScore.mockReturnValue(25);
  mockAnalyzeText.mockReturnValue({ score: 25 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── humanizeSentenceWithLLM ─────────────────────────────────────────

describe("humanizeSentenceWithLLM", () => {
  it("envoie la phrase au LLM et retourne des variantes", async () => {
    mockChatCompletion.mockResolvedValueOnce({
      content: "Ceci est une version réécrite.",
      model: "claude-3-haiku",
      provider: "anthropic",
      usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
    });
    mockQuickHeuristicScore.mockReturnValue(25);

    const result = await humanizeSentenceWithLLM(1, "Phrase originale suspecte.", 75, {
      mode: "naturel",
      intensity: "moderate",
    });

    expect(result.sentenceId).toBe(1);
    expect(result.originalText).toBe("Phrase originale suspecte.");
    expect(result.source).toBe("llm");
    expect(result.provider).toBe("anthropic");
    expect(result.tokensUsed).toBe(120);
    expect(result.proposals).toHaveLength(1);
    expect(result.proposals[0].text).toBe("Ceci est une version réécrite.");
  });

  it("génère plusieurs variantes si demandé et séparées par ---VARIANT---", async () => {
    mockChatCompletion.mockResolvedValueOnce({
      content: "Variante A.\n---VARIANT---\nVariante B.",
      model: "auto",
      provider: "openai",
      usage: { total_tokens: 80 },
    });
    mockQuickHeuristicScore
      .mockReturnValueOnce(20)
      .mockReturnValueOnce(15);

    const result = await humanizeSentenceWithLLM(2, "Texte IA détecté.", 80, {
      mode: "professionnel",
      intensity: "aggressive",
      variantCount: 2,
    });

    expect(result.proposals).toHaveLength(2);
    // Triées par score croissant
    expect(result.proposals[0].version).toBe("B");
    expect(result.proposals[1].version).toBe("A");
  });

  it("lance une erreur si OmniRoute est indisponible", async () => {
    mockCheckStatus.mockResolvedValueOnce({ available: false, error: "ECONNREFUSED" });

    await expect(
      humanizeSentenceWithLLM(1, "Phrase.", 60, { mode: "naturel", intensity: "light" }),
    ).rejects.toThrow("OmniRoute indisponible");
  });

  it("détecte la langue française pour les phrases en français", async () => {
    mockChatCompletion.mockResolvedValueOnce({
      content: "Phrase ok.",
      model: "auto",
    });
    mockQuickHeuristicScore.mockReturnValue(30);

    await humanizeSentenceWithLLM(1, "Le chat est sur le tapis.", 50, {
      mode: "naturel",
      intensity: "light",
    });

    // Vérifier que le prompt système contient du français
    const callArgs = mockChatCompletion.mock.calls[0][0];
    const systemMsg = callArgs.messages[0].content;
    expect(systemMsg).toContain("écrivain");
  });
});

// ── humanizeBatchWithLLM ────────────────────────────────────────────

describe("humanizeBatchWithLLM", () => {
  it("traite un lot de phrases en parallèle", async () => {
    mockChatCompletion
      .mockResolvedValueOnce({ content: "R1.", model: "auto", usage: { total_tokens: 50 } })
      .mockResolvedValueOnce({ content: "R2.", model: "auto", usage: { total_tokens: 50 } })
      .mockResolvedValueOnce({ content: "R3.", model: "auto", usage: { total_tokens: 50 } });
    mockQuickHeuristicScore.mockReturnValue(20);

    const progressCalls: number[][] = [];
    const results = await humanizeBatchWithLLM(
      [
        { id: 1, text: "Phrase 1.", score: 70 },
        { id: 2, text: "Phrase 2.", score: 80 },
        { id: 3, text: "Phrase 3.", score: 60 },
      ],
      {
        mode: "naturel",
        intensity: "moderate",
        onProgress: (c, t) => progressCalls.push([c, t]),
      },
    );

    expect(results).toHaveLength(3);
    expect(results[0].sentenceId).toBe(1);
    expect(results[1].sentenceId).toBe(2);
    expect(results[2].sentenceId).toBe(3);
  });

  it("tolère les échecs individuels (silencieux)", async () => {
    mockChatCompletion
      .mockResolvedValueOnce({ content: "OK.", model: "auto" })
      .mockRejectedValueOnce(new Error("quota exceeded"))
      .mockResolvedValueOnce({ content: "OK2.", model: "auto" });
    mockQuickHeuristicScore.mockReturnValue(20);

    const results = await humanizeBatchWithLLM(
      [
        { id: 1, text: "P1.", score: 70 },
        { id: 2, text: "P2.", score: 80 },
        { id: 3, text: "P3.", score: 60 },
      ],
      { mode: "naturel", intensity: "light" },
    );

    // Seules les phrases réussies sont retournées
    expect(results).toHaveLength(2);
    expect(results.map(r => r.sentenceId)).toEqual([1, 3]);
  });
});

// ── isLLMAvailable ──────────────────────────────────────────────────

describe("isLLMAvailable", () => {
  it("retourne true quand OmniRoute est disponible", async () => {
    mockCheckStatus.mockResolvedValueOnce({ available: true, modelCount: 50, latencyMs: 5 });
    expect(await isLLMAvailable()).toBe(true);
  });

  it("retourne false quand OmniRoute est indisponible", async () => {
    mockCheckStatus.mockResolvedValueOnce({ available: false, error: "timeout" });
    expect(await isLLMAvailable()).toBe(false);
  });
});

// ── getOmniRouteStats ───────────────────────────────────────────────

describe("getOmniRouteStats", () => {
  it("retourne les stats du gateway", async () => {
    mockCheckStatus.mockResolvedValueOnce({ available: true, modelCount: 236, latencyMs: 12 });
    const stats = await getOmniRouteStats();
    expect(stats.available).toBe(true);
    expect(stats.modelCount).toBe(236);
    expect(stats.latencyMs).toBe(12);
  });
});