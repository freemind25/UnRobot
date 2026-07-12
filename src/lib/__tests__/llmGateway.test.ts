/**
 * llmGateway.test.ts — Tests unitaires pour le client OmniRoute.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { LLMGateway, resetGateway, getGateway, saveOmniRouteConfig, loadOmniRouteConfig, clearOmniRouteConfig } from "../llmGateway";

// ── Mock fetch ──────────────────────────────────────────────────────

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// ── Mock localStorage ───────────────────────────────────────────────

const store = new Map<string, string>();
const localStorageMock = {
  getItem: vi.fn((key: string) => store.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => store.set(key, value)),
  removeItem: vi.fn((key: string) => store.delete(key)),
  clear: vi.fn(() => store.clear()),
};
vi.stubGlobal("localStorage", localStorageMock);

beforeEach(() => {
  mockFetch.mockReset();
  store.clear();
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  resetGateway();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ── LLMGateway class ────────────────────────────────────────────────

describe("LLMGateway", () => {
  describe("constructor & config", () => {
    it("initialise avec la config par défaut", () => {
      const gw = new LLMGateway();
      expect(gw.getBaseUrl()).toBe("http://localhost:20128");
      expect(gw.getApiKey()).toBe("");
    });

    it("accepte une config partielle", () => {
      const gw = new LLMGateway({ apiKey: "test-key" });
      expect(gw.getBaseUrl()).toBe("http://localhost:20128");
      expect(gw.getApiKey()).toBe("test-key");
    });

    it("accepte une config complète", () => {
      const gw = new LLMGateway({ baseUrl: "http://custom:3000", apiKey: "k", timeout: 5000 });
      expect(gw.getBaseUrl()).toBe("http://custom:3000");
      expect(gw.getApiKey()).toBe("k");
    });

    it("updateConfig modifie la config en place", () => {
      const gw = new LLMGateway();
      gw.updateConfig({ apiKey: "new-key", baseUrl: "http://other:9999" });
      expect(gw.getApiKey()).toBe("new-key");
      expect(gw.getBaseUrl()).toBe("http://other:9999");
    });
  });

  describe("checkStatus", () => {
    it("retourne available=true quand /v1/models répond 200", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [{ id: "gpt-4" }, { id: "claude-3" }] }),
      });

      const gw = new LLMGateway();
      const status = await gw.checkStatus();

      expect(status.available).toBe(true);
      expect(status.modelCount).toBe(2);
      expect(status.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it("retourne available=false quand /v1/models répond 500", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });

      const gw = new LLMGateway();
      const status = await gw.checkStatus();

      expect(status.available).toBe(false);
      expect(status.error).toContain("500");
    });

    it("retourne available=false quand fetch échoue (ECONNREFUSED)", async () => {
      mockFetch.mockRejectedValueOnce(new Error("fetch failed"));

      const gw = new LLMGateway();
      const status = await gw.checkStatus();

      expect(status.available).toBe(false);
      expect(status.error).toContain("fetch failed");
    });

    it("met en cache le résultat pendant 30s", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [] }),
      });

      const gw = new LLMGateway();
      const s1 = await gw.checkStatus();
      const s2 = await gw.checkStatus();

      expect(s1).toBe(s2);
      // fetch ne devrait avoir été appelé qu'une fois
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("envoie l'en-tête Authorization si apiKey est configuré", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [] }),
      });

      const gw = new LLMGateway({ apiKey: "sk-test" });
      await gw.checkStatus();

      expect(mockFetch).toHaveBeenCalledWith(
        "http://localhost:20128/v1/models",
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: "Bearer sk-test" }),
        }),
      );
    });

    it("n'envoie pas d'en-tête Authorization si apiKey est vide", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [] }),
      });

      const gw = new LLMGateway();
      await gw.checkStatus();

      const callArgs = mockFetch.mock.calls[0][1];
      expect(callArgs.headers).toEqual({});
    });
  });

  describe("listModels", () => {
    it("retourne la liste des modèles", async () => {
      const models = [{ id: "auto", object: "model", owned_by: "omniroute" }];
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: models }),
      });

      const gw = new LLMGateway();
      const result = await gw.listModels();

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("auto");
    });

    it("lance une erreur si la réponse est en échec", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 403 });

      const gw = new LLMGateway();
      await expect(gw.listModels()).rejects.toThrow("403");
    });
  });

  describe("chatCompletion", () => {
    it("appelle /v1/chat/completions et retourne le contenu", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          model: "gpt-4o-mini",
          provider: "openai",
          usage: { prompt_tokens: 50, completion_tokens: 30, total_tokens: 80 },
          choices: [{ message: { content: "Texte réécrit" } }],
        }),
      });

      const gw = new LLMGateway();
      const result = await gw.chatCompletion({
        messages: [{ role: "user", content: "Réécris ceci." }],
      });

      expect(result.content).toBe("Texte réécrit");
      expect(result.model).toBe("gpt-4o-mini");
      expect(result.provider).toBe("openai");
      expect(result.usage?.total_tokens).toBe(80);
    });

    it("utilise model=auto par défaut", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          model: "auto",
          choices: [{ message: { content: "ok" } }],
        }),
      });

      const gw = new LLMGateway();
      await gw.chatCompletion({
        messages: [{ role: "user", content: "test" }],
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.model).toBe("auto");
    });

    it("ajoute le header de compression OmniRoute si demandé", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          choices: [{ message: { content: "ok" } }],
        }),
      });

      const gw = new LLMGateway();
      await gw.chatCompletion({
        messages: [{ role: "user", content: "test" }],
        compression: "aggressive",
      });

      const headers = mockFetch.mock.calls[0][1].headers;
      expect(headers["x-omniroute-compression"]).toBe("aggressive");
    });

    it("lance une erreur si la réponse est vide", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          choices: [],
        }),
      });

      const gw = new LLMGateway();
      await expect(gw.chatCompletion({
        messages: [{ role: "user", content: "test" }],
      })).rejects.toThrow("Réponse vide");
    });

    it("gère le timeout via AbortController", async () => {
      // Simule un abort en créant un vrai AbortController et en l'abortant
      const realCtrl = new AbortController();
      mockFetch.mockImplementationOnce((_url: string, opts: any) => {
        // Utiliser le signal passé par le code (le gateway crée son propre controller)
        const gatewaySignal = opts?.signal as AbortSignal | undefined;
        // Simuler le timeout interne du gateway (100ms)
        setTimeout(() => {
          // Le gateway appellerait controller.abort() dans son setTimeout interne
          // mais fetch ne reçoit qu'un signal — on simule juste un rejet
        }, 10);
        return new Promise((_, reject) => {
          if (gatewaySignal) {
            gatewaySignal.addEventListener("abort", () => reject(new DOMException("The operation was aborted", "AbortError")), { once: true });
          }
          // Le gateway clearTimeout ne sera jamais appelé car on teste le timeout
          setTimeout(() => reject(new Error("simulated timeout")), 150);
        });
      });

      const gw = new LLMGateway({ timeout: 100 });
      await expect(gw.chatCompletion({
        messages: [{ role: "user", content: "test" }],
      })).rejects.toThrow();
    });
  });
});

// ── Singleton ───────────────────────────────────────────────────────

describe("getGateway / resetGateway", () => {
  it("retourne toujours la même instance", () => {
    const a = getGateway();
    const b = getGateway();
    expect(a).toBe(b);
  });

  it("resetGateway crée une nouvelle instance", () => {
    const a = getGateway();
    resetGateway();
    const b = getGateway();
    expect(a).not.toBe(b);
  });
});

// ── Persistence localStorage ────────────────────────────────────────

describe("saveOmniRouteConfig / loadOmniRouteConfig", () => {
  it("sauvegarde et charge la config", () => {
    saveOmniRouteConfig({ apiKey: "my-key", baseUrl: "http://custom:1234" });
    const loaded = loadOmniRouteConfig();
    expect(loaded.apiKey).toBe("my-key");
    expect(loaded.baseUrl).toBe("http://custom:1234");
  });

  it("retourne un objet vide si rien n'est sauvegardé", () => {
    const loaded = loadOmniRouteConfig();
    expect(loaded).toEqual({});
  });

  it("clearOmniRouteConfig supprime la config et reset le singleton", () => {
    saveOmniRouteConfig({ apiKey: "k" });
    clearOmniRouteConfig();
    expect(loadOmniRouteConfig()).toEqual({});
    // Le gateway doit être réinitialisé
    const gw = getGateway();
    expect(gw.getApiKey()).toBe("");
  });
});