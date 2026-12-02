import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { usePlagiarism } from "../usePlagiarism";
import type { PlagiarismResult, ReferenceDocument } from "@/lib/plagiarism";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const plagiarism = vi.hoisted(() => ({
  corpus: [] as ReferenceDocument[],
  ensureCorpusLoaded: vi.fn(() => Promise.resolve()),
  getCorpus: vi.fn(() => plagiarism.corpus),
  addReference: vi.fn(),
  removeReference: vi.fn(() => true),
  clearCorpus: vi.fn(),
  getCorpusSize: vi.fn(() => plagiarism.corpus.length),
  analyzePlagiarism: vi.fn(),
}));
vi.mock("@/lib/plagiarism", () => plagiarism);

const doc = (id: string): ReferenceDocument =>
  ({ id, name: `ref-${id}`, text: "texte" }) as ReferenceDocument;

const result = (overallScore: number): PlagiarismResult =>
  ({ overallScore }) as PlagiarismResult;

describe("usePlagiarism", () => {
  beforeEach(() => {
    // `clearAllMocks` efface les appels mais conserve les implémentations par
    // défaut déclarées plus haut (getCorpus, removeReference…).
    plagiarism.corpus = [doc("a"), doc("b")];
    vi.clearAllMocks();
  });

  it("loads the persisted corpus on mount", async () => {
    const { result: hook } = renderHook(() => usePlagiarism());

    await waitFor(() => expect(hook.current.references).toHaveLength(2));

    expect(plagiarism.ensureCorpusLoaded).toHaveBeenCalledTimes(1);
    expect(hook.current.references.map((r) => r.id)).toEqual(["a", "b"]);
    expect(hook.current.corpusSize).toBe(2);
  });

  it("refuses to check against an empty corpus", () => {
    plagiarism.corpus = [];
    const { result: hook } = renderHook(() => usePlagiarism());

    act(() => hook.current.checkPlagiarism("un texte"));

    expect(toast.error).toHaveBeenCalledWith(
      "Ajoutez au moins un document de référence.",
    );
    expect(plagiarism.analyzePlagiarism).not.toHaveBeenCalled();
    expect(hook.current.isChecking).toBe(false);
  });

  it("publishes a similarity warning when the analysis finds matches", async () => {
    plagiarism.analyzePlagiarism.mockResolvedValue(result(42));
    const { result: hook } = renderHook(() => usePlagiarism());
    await waitFor(() => expect(hook.current.corpusSize).toBe(2));

    act(() => hook.current.checkPlagiarism("un texte", { similarityThreshold: 0.5 }));
    expect(hook.current.isChecking).toBe(true);

    await waitFor(() => expect(hook.current.isChecking).toBe(false));

    expect(plagiarism.analyzePlagiarism).toHaveBeenCalledWith("un texte", {
      similarityThreshold: 0.5,
    });
    expect(hook.current.lastResult).toMatchObject({ overallScore: 42 });
    expect(toast.warning).toHaveBeenCalledWith("Similarité : 42%");
  });

  it("confirms the absence of similarity and recovers from a failure", async () => {
    plagiarism.analyzePlagiarism.mockResolvedValueOnce(result(0));
    const { result: hook } = renderHook(() => usePlagiarism());
    await waitFor(() => expect(hook.current.corpusSize).toBe(2));

    act(() => hook.current.checkPlagiarism("texte original"));
    await waitFor(() => expect(hook.current.isChecking).toBe(false));
    expect(toast.success).toHaveBeenCalledWith("Aucune similarité détectée.");
    expect(hook.current.lastResult).toMatchObject({ overallScore: 0 });

    plagiarism.analyzePlagiarism.mockRejectedValueOnce(new Error("indexeddb"));
    act(() => hook.current.checkPlagiarism("texte original"));
    await waitFor(() => expect(hook.current.isChecking).toBe(false));
    expect(plagiarism.analyzePlagiarism).toHaveBeenCalledTimes(2);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("adds, removes and clears references while keeping the list in sync", () => {
    const { result: hook } = renderHook(() => usePlagiarism());
    const added = doc("c");
    plagiarism.addReference.mockImplementation(() => {
      plagiarism.corpus = [...plagiarism.corpus, added];
      return added;
    });

    let returned: ReferenceDocument | undefined;
    act(() => {
      returned = hook.current.addRef("nouveau texte", "ma-ref");
    });

    expect(plagiarism.addReference).toHaveBeenCalledWith("nouveau texte", "ma-ref");
    expect(returned).toBe(added);
    expect(hook.current.references).toHaveLength(3);
    expect(hook.current.corpusSize).toBe(3);
    expect(toast.success).toHaveBeenCalledWith("« ma-ref » ajouté");

    plagiarism.removeReference.mockReturnValueOnce(true);
    plagiarism.corpus = [doc("a")];
    act(() => hook.current.removeRef("b"));
    expect(toast.success).toHaveBeenCalledWith("Référence supprimée");
    expect(hook.current.corpusSize).toBe(1);

    plagiarism.removeReference.mockReturnValueOnce(false);
    toast.success.mockClear();
    act(() => hook.current.removeRef("inconnu"));
    expect(toast.success).not.toHaveBeenCalled();

    plagiarism.corpus = [];
    act(() => hook.current.clearAllRefs());
    expect(plagiarism.clearCorpus).toHaveBeenCalledTimes(1);
    expect(hook.current.references).toEqual([]);
    expect(hook.current.lastResult).toBeNull();
    expect(toast.success).toHaveBeenCalledWith("Corpus vidé");
  });

  it("imports a reference file and reports the unreadable cases", async () => {
    const { result: hook } = renderHook(() => usePlagiarism());
    plagiarism.addReference.mockImplementation(() => doc("f"));

    await act(async () => {
      await hook.current.importFile({
        name: "ref.txt",
        text: async () => "contenu du fichier",
      } as unknown as File);
    });
    expect(plagiarism.addReference).toHaveBeenCalledWith(
      "contenu du fichier",
      "ref.txt",
    );

    toast.error.mockClear();
    await act(async () => {
      await hook.current.importFile({
        name: "vide.txt",
        text: async () => "   \n",
      } as unknown as File);
    });
    expect(toast.error).toHaveBeenCalledWith("Fichier vide.");
    expect(plagiarism.addReference).toHaveBeenCalledTimes(1);

    toast.error.mockClear();
    await act(async () => {
      await hook.current.importFile({
        name: "casse.txt",
        text: async () => {
          throw new Error("illisible");
        },
      } as unknown as File);
    });
    expect(toast.error).toHaveBeenCalledWith("Lecture impossible.");
  });
});
