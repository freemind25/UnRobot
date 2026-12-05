import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTextCleaner } from "../useTextCleaner";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const STORAGE_KEY = "unrobot:draft-text";
const HISTORY_KEY = "unrobot:undo-history";
const VARIATION_KEY = "unrobot:variation";

/** Double minimal du Web Worker : il enregistre les messages envoyés et laisse
 *  le test déclencher `onmessage` / `onerror`, comme le ferait le vrai worker. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  posted: unknown[] = [];
  terminate = vi.fn();

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown) {
    this.posted.push(message);
  }

  static get last(): FakeWorker {
    return FakeWorker.instances[FakeWorker.instances.length - 1];
  }
}

const emit = (worker: FakeWorker, data: unknown) => {
  act(() => worker.onmessage?.({ data }));
};

const HUMANIZE_RESULT = (modificationsCount: number) => ({
  humanizedText: `humanisé (${modificationsCount})`,
  modificationsCount,
});

describe("useTextCleaner", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal("Worker", FakeWorker);
    localStorage.clear();
    toast.success.mockClear();
    toast.error.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("restores the persisted draft and creates the processing worker", () => {
    localStorage.setItem(STORAGE_KEY, "texte persistant");
    const { result, unmount } = renderHook(() => useTextCleaner());

    expect(result.current.text).toBe("texte persistant");
    expect(result.current.wordCount).toBe(2);
    expect(FakeWorker.instances).toHaveLength(1);

    unmount();
    expect(FakeWorker.last.terminate).toHaveBeenCalled();
  });

  it("starts empty when the local storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("mode privé");
    });

    const { result } = renderHook(() => useTextCleaner());

    expect(result.current.text).toBe("");
    expect(result.current.wordCount).toBe(0);
  });

  it("reports a worker start failure and keeps the hook inert", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          throw new Error("workers indisponibles");
        }
      },
    );

    const { result, unmount } = renderHook(() => useTextCleaner());
    act(() => result.current.setText("du texte"));
    act(() => result.current.performClean());
    act(() => result.current.performHumanize());

    expect(toast.error).toHaveBeenCalledWith(
      "Le moteur de traitement n'a pas pu démarrer. Réessayez en rafraîchissant la page.",
    );
    expect(result.current.isProcessing).toBe(false);
    expect(result.current.isHumanizing).toBe(false);
    expect(() => unmount()).not.toThrow();
  });

  it("cleans the text through the worker and publishes the stats", () => {
    const { result } = renderHook(() => useTextCleaner());
    const stats = { wordsRemoved: 3, spacesFixed: 1 };

    act(() => result.current.setText("texte  à   nettoyer"));
    act(() => result.current.performClean());

    expect(FakeWorker.last.posted).toEqual([
      { action: "clean", text: "texte  à   nettoyer" },
    ]);
    expect(result.current.isProcessing).toBe(true);
    expect(result.current.canUndo).toBe(true);

    emit(FakeWorker.last, {
      action: "clean",
      result: { cleanedText: "texte à nettoyer", stats },
    });

    expect(result.current.text).toBe("texte à nettoyer");
    expect(result.current.stats).toBe(stats);
    expect(result.current.isCleaned).toBe(true);
    expect(result.current.isProcessing).toBe(false);
    expect(toast.success).toHaveBeenCalledWith("Nettoyage terminé");
  });

  it("humanizes with the current options and pluralises the toast", () => {
    const profile = { id: "p1", name: "Profil" };
    const { result } = renderHook(() => useTextCleaner());

    act(() => {
      result.current.setText("un texte à humaniser");
      result.current.setIntensity("aggressive");
      result.current.setMode("academique");
      result.current.setUntilNatural(true);
    });
    act(() => result.current.setProfile(profile as never));
    act(() => result.current.performHumanize());

    expect(FakeWorker.last.posted).toEqual([
      {
        action: "humanize",
        text: "un texte à humaniser",
        options: {
          intensity: "aggressive",
          mode: "academique",
          variation: 0,
          targetScore: 30,
          maxPasses: 5,
          profile,
        },
      },
    ]);
    expect(result.current.isHumanizing).toBe(true);

    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(3) });

    expect(result.current.text).toBe("humanisé (3)");
    expect(result.current.isHumanized).toBe(true);
    expect(result.current.isHumanizing).toBe(false);
    expect(result.current.humanizeStats).toMatchObject({ modificationsCount: 3 });
    expect(toast.success).toHaveBeenLastCalledWith(
      "Humanisation terminée — 3 modifications",
    );
  });

  it("keeps the singular form when a single modification is reported", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("un texte"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });

    expect(toast.success).toHaveBeenLastCalledWith(
      "Humanisation terminée — 1 modification",
    );
  });

  it("ignores messages that are neither clean nor humanize", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("un texte"));
    emit(FakeWorker.last, { action: "inconnu", result: {} });

    expect(result.current.text).toBe("un texte");
    expect(result.current.isCleaned).toBe(false);
    expect(result.current.isHumanized).toBe(false);
  });

  it("reports worker errors and clears the pending flags", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("un texte"));
    act(() => result.current.performClean());
    act(() => FakeWorker.last.onerror?.(new Event("error")));

    expect(result.current.isProcessing).toBe(false);
    expect(result.current.isHumanizing).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(
      "Une erreur est survenue pendant le traitement, veuillez réessayer.",
    );
  });

  it("undoes back to the previous version and clears the stale results", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("version initiale"));
    act(() => result.current.performClean());
    emit(FakeWorker.last, {
      action: "clean",
      result: { cleanedText: "version nettoyée", stats: {} },
    });

    act(() => result.current.undo());

    expect(result.current.text).toBe("version initiale");
    expect(result.current.isCleaned).toBe(false);
    expect(result.current.stats).toBeNull();
    expect(result.current.canUndo).toBe(false);
    expect(toast.success).toHaveBeenCalledWith("Version précédente restaurée");

    toast.success.mockClear();
    act(() => result.current.undo());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("keeps at most five snapshots in the undo history", () => {
    const { result } = renderHook(() => useTextCleaner());

    for (let i = 0; i < 7; i++) {
      act(() => result.current.setText(`version ${i}`));
      act(() => result.current.performClean());
    }

    for (let i = 0; i < 5; i++) act(() => result.current.undo());

    // Les sept versions ne tiennent pas : seules les cinq dernières restent.
    expect(result.current.canUndo).toBe(false);
    expect(result.current.text).toBe("version 2");
  });

  it("clears everything, including the persisted draft", () => {
    const { result } = renderHook(() => useTextCleaner());
    localStorage.setItem(STORAGE_KEY, "à supprimer");

    act(() => result.current.setText("à supprimer"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(2) });

    act(() => result.current.clearAll());

    expect(result.current.text).toBe("");
    expect(result.current.wordCount).toBe(0);
    expect(result.current.humanizeStats).toBeNull();
    expect(result.current.canUndo).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("persists the draft after a one-second debounce and drops it when empty", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("brouillon"));
    act(() => vi.advanceTimersByTime(500));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    act(() => vi.advanceTimersByTime(600));
    expect(localStorage.getItem(STORAGE_KEY)).toBe("brouillon");

    act(() => result.current.clearAll());
    act(() => vi.advanceTimersByTime(1000));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("keeps the pre-humanisation text undoable after a reload", () => {
    // AUD-FUNC-001 : l'original était perdu dès que l'onglet était rechargé.
    const first = renderHook(() => useTextCleaner());

    act(() => first.result.current.setText("texte original"));
    act(() => first.result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(3) });
    expect(first.result.current.text).toBe("humanisé (3)");
    first.unmount();

    const second = renderHook(() => useTextCleaner());
    expect(second.result.current.canUndo).toBe(true);

    act(() => second.result.current.undo());
    expect(second.result.current.text).toBe("texte original");
  });

  it("applies mode and intensity passed as overrides in the same click", () => {
    // AUD-FUNC-005 : setIntensity puis performHumanize partait avec l'ancien réglage.
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("un texte"));
    act(() => result.current.performHumanize({ intensity: "light", mode: "academique" }));

    expect(FakeWorker.last.posted).toEqual([
      {
        action: "humanize",
        text: "un texte",
        options: {
          intensity: "light",
          mode: "academique",
          variation: 0,
          targetScore: undefined,
          maxPasses: 5,
          profile: null,
        },
      },
    ]);
  });

  it("re-humanizes the original text with an incremented variation", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("texte original"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });

    act(() => result.current.varyHumanize());

    const posted = FakeWorker.last.posted.at(-1) as {
      text: string;
      options: { variation: number };
    };
    expect(posted.text).toBe("texte original");
    expect(posted.options.variation).toBe(1);
    expect(result.current.variation).toBe(1);
  });

  it("resets the variation when Humaniser is used again", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("texte"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    act(() => result.current.varyHumanize());
    expect(result.current.variation).toBe(1);

    act(() => result.current.performHumanize());

    const posted = FakeWorker.last.posted.at(-1) as { options: { variation: number } };
    expect(posted.options.variation).toBe(0);
    expect(result.current.variation).toBe(0);
  });

  it("varies from the input of the last humanisation, not from its output", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("version zéro"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    // Deuxième humanisation : l'entrée est déjà le texte humanisé.
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(2) });

    act(() => result.current.varyHumanize());

    const posted = FakeWorker.last.posted.at(-1) as { text: string };
    expect(posted.text).toBe("humanisé (1)");
  });

  it("restores the variation after a reload so Varier stays fresh", () => {
    const first = renderHook(() => useTextCleaner());
    act(() => first.result.current.setText("texte de départ"));
    act(() => first.result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    act(() => first.result.current.varyHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(2) });
    expect(first.result.current.variation).toBe(1);
    first.unmount();

    const second = renderHook(() => useTextCleaner());
    const persisted = JSON.parse(localStorage.getItem(VARIATION_KEY) ?? "{}") as Record<
      string,
      number
    >;
    expect(Object.values(persisted)).toEqual([1]);

    act(() => second.result.current.varyHumanize());
    const posted = FakeWorker.last.posted.at(-1) as { options: { variation: number } };
    expect(posted.options.variation).toBe(2);
  });

  it("clears the persisted variation with everything else", () => {
    const { result } = renderHook(() => useTextCleaner());
    act(() => result.current.setText("texte"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    act(() => result.current.varyHumanize());
    expect(localStorage.getItem(VARIATION_KEY)).not.toBeNull();

    act(() => result.current.clearAll());
    expect(localStorage.getItem(VARIATION_KEY)).toBeNull();
    expect(result.current.variation).toBe(0);
  });

  it("suit les variantes déjà vues par texte, pas globalement", () => {
    const { result } = renderHook(() => useTextCleaner());
    const lastVariation = () =>
      (FakeWorker.last.posted.at(-1) as { options: { variation: number } }).options.variation;

    // Texte A : référence puis première variante.
    act(() => result.current.setText("texte A"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    act(() => result.current.varyHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(2) });
    expect(lastVariation()).toBe(1);

    // Texte B : un compteur global demanderait la variante 2 ; le suivi par
    // texte repart à la première variante de B.
    act(() => result.current.setText("texte B"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(3) });
    act(() => result.current.varyHumanize());
    expect(lastVariation()).toBe(1);

    // Retour au texte A : la variante 1 a déjà été vue, donc on passe à 2.
    act(() => result.current.setText("texte A"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(4) });
    expect(lastVariation()).toBe(0);
    act(() => result.current.varyHumanize());
    expect(lastVariation()).toBe(2);
  });

  it("drops the persisted undo history when everything is cleared", () => {
    const { result } = renderHook(() => useTextCleaner());

    act(() => result.current.setText("à supprimer"));
    act(() => result.current.performHumanize());
    emit(FakeWorker.last, { action: "humanize", result: HUMANIZE_RESULT(1) });
    expect(localStorage.getItem(HISTORY_KEY)).not.toBeNull();

    act(() => result.current.clearAll());
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
  });

  it("ignores storage quota errors while persisting", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useTextCleaner());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });

    // L'échec d'écriture est avalé : le décompte ne doit simplement pas lever.
    act(() => result.current.setText("brouillon"));
    act(() => vi.advanceTimersByTime(1000));
  });
});
