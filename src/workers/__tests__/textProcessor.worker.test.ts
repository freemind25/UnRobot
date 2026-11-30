/**
 * Tests du worker de traitement de texte (src/workers/textProcessor.worker.ts).
 *
 * Le worker ne contient que de l'orchestration : on remplace `self` par une
 * portée factice avant d'importer le module, puis on lui envoie des messages
 * comme le ferait le thread principal.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

type MessageHandler = (event: { data: unknown }) => void;

interface FakeWorkerScope {
  onmessage: MessageHandler | null;
  postMessage: ReturnType<typeof vi.fn>;
}

const TEXT = [
  "Le chat dort sur le canapé.",
  "Il rêve peut-être de la mer et des mouettes.",
  "La nuit tombe doucement sur le quartier.",
].join(" ");

async function loadWorker(): Promise<FakeWorkerScope> {
  vi.resetModules();
  const scope: FakeWorkerScope = { onmessage: null, postMessage: vi.fn() };
  vi.stubGlobal("self", scope);
  await import("../textProcessor.worker");
  return scope;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("messages invalides", () => {
  it("ignore tout message qui n'est pas une action connue avec un texte", async () => {
    const scope = await loadWorker();
    expect(scope.onmessage).toBeTypeOf("function");

    const invalidMessages: unknown[] = [
      null,
      42,
      "humanize",
      [],
      {},
      { action: "inconnue", text: TEXT },
      { action: "clean" },
      { action: "clean", text: 42 },
    ];

    for (const data of invalidMessages) {
      scope.onmessage?.({ data });
    }

    expect(scope.postMessage).not.toHaveBeenCalled();
  });
});

describe("action clean", () => {
  it("renvoie le texte nettoyé et les statistiques", async () => {
    const scope = await loadWorker();

    scope.onmessage?.({ data: { action: "clean", text: "a\u00A0b\u200Bc" } });

    expect(scope.postMessage).toHaveBeenCalledTimes(1);
    const [message] = scope.postMessage.mock.calls[0] as [
      { action: string; result: { cleanedText: string; stats: { totalCleaned: number } } },
    ];
    expect(message.action).toBe("clean");
    expect(message.result.cleanedText).toBe("a b c");
    expect(message.result.stats.totalCleaned).toBe(2);
  });
});

describe("action humanize", () => {
  it("humanise avec les options par défaut", async () => {
    const scope = await loadWorker();

    scope.onmessage?.({ data: { action: "humanize", text: TEXT } });

    expect(scope.postMessage).toHaveBeenCalledTimes(1);
    const [message] = scope.postMessage.mock.calls[0] as [
      { action: string; result: { humanizedText: string; intensity: string; mode: string } },
    ];
    expect(message.action).toBe("humanize");
    expect(typeof message.result.humanizedText).toBe("string");
    expect(message.result.humanizedText.length).toBeGreaterThan(0);
    expect(message.result.intensity).toBe("moderate");
  });

  it("transmet les options reçues", async () => {
    const scope = await loadWorker();

    scope.onmessage?.({
      data: { action: "humanize", text: TEXT, options: { intensity: "light", mode: "academique" } },
    });

    const [message] = scope.postMessage.mock.calls[0] as [
      { result: { intensity: string; mode: string } },
    ];
    expect(message.result.intensity).toBe("light");
    expect(message.result.mode).toBe("academique");
  });
});
