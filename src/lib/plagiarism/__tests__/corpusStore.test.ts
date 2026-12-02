/**
 * corpusStore — persistance IndexedDB du corpus plagiat.
 *
 * jsdom ne fournit pas IndexedDB : les tests installent un faux minimal
 * (open/transaction/objectStore) qui reproduit la sémantique asynchrone des
 * événements (onsuccess, oncomplete), pas un moteur complet.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  loadCorpusFromDB,
  saveDocToDB,
  removeDocFromDB,
  clearCorpusDB,
  getCorpusDBSize,
} from "../corpusStore";
import type { ReferenceDocument } from "../types";

type Row = Record<string, unknown>;

function installFakeIndexedDB() {
  const stores = new Map<string, Map<string, Row>>();

  const db = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      stores.set(name, new Map());
      return {};
    },
    close: () => {},
    transaction: (storeName: string) => {
      const store = stores.get(storeName) ?? new Map<string, Row>();
      stores.set(storeName, store);
      const tx: Record<string, unknown> = {};
      // Les handlers sont assignés *après* l'opération : les lire au moment
      // où l'événement est délivré, jamais au moment de l'appel.
      const commit = () =>
        queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());

      tx.objectStore = () => ({
        put: (row: Row) => {
          store.set(row.id as string, row);
          commit();
        },
        delete: (id: string) => {
          store.delete(id);
          commit();
        },
        clear: () => {
          store.clear();
          commit();
        },
        getAll: () => {
          const req: Record<string, unknown> = { result: [...store.values()] };
          queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.call(req));
          return req;
        },
        count: () => {
          const req: Record<string, unknown> = { result: store.size };
          queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.call(req));
          return req;
        },
      });
      return tx;
    },
  };

  const open = () => {
    const req: Record<string, unknown> = { result: db };
    queueMicrotask(() => {
      (req.onupgradeneeded as (() => void) | undefined)?.call(req);
      (req.onsuccess as (() => void) | undefined)?.call(req);
    });
    return req;
  };

  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    writable: true,
    value: { open },
  });
  return { stores };
}

function reference(overrides: Partial<ReferenceDocument> = {}): ReferenceDocument {
  return {
    id: "doc-1",
    name: "référence.txt",
    text: "un texte de référence pour le corpus",
    signature: new Uint32Array([1, 2, 3]),
    winnowFingerprint: new Uint32Array([4, 5]),
    shingleCount: 7,
    shingles4: ["a", "b"],
    charNgrams: ["abcde"],
    tokens: ["texte", "référence"],
    stemmedShingles3: ["tex réf cor"],
    lang: "fr",
    addedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  installFakeIndexedDB();
});

afterEach(() => {
  // Supprime le faux IndexedDB pour ne pas fuiter dans les autres suites
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe("saveDocToDB / loadCorpusFromDB", () => {
  it("persiste et relit un document en restaurant les TypedArrays", async () => {
    await saveDocToDB(reference());

    const [loaded] = await loadCorpusFromDB();

    expect(loaded.id).toBe("doc-1");
    expect(loaded.name).toBe("référence.txt");
    expect(loaded.signature).toBeInstanceOf(Uint32Array);
    expect(Array.from(loaded.signature)).toEqual([1, 2, 3]);
    expect(loaded.winnowFingerprint).toBeInstanceOf(Uint32Array);
    expect(Array.from(loaded.winnowFingerprint)).toEqual([4, 5]);
    expect(loaded.shingles4).toEqual(["a", "b"]);
    expect(loaded.lang).toBe("fr");
  });

  it("remplace un document existant au lieu de le dupliquer", async () => {
    await saveDocToDB(reference({ name: "v1" }));
    await saveDocToDB(reference({ name: "v2" }));

    const loaded = await loadCorpusFromDB();

    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe("v2");
  });

  it("renvoie un corpus vide quand la base est vide", async () => {
    await expect(loadCorpusFromDB()).resolves.toEqual([]);
  });

  it("renvoie un corpus vide quand IndexedDB est absent", async () => {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    await expect(loadCorpusFromDB()).resolves.toEqual([]);
    // Les écritures échouent en silence : aucune exception ne doit remonter
    await expect(saveDocToDB(reference())).resolves.toBeUndefined();
    await expect(removeDocFromDB("doc-1")).resolves.toBeUndefined();
    await expect(clearCorpusDB()).resolves.toBeUndefined();
    await expect(getCorpusDBSize()).resolves.toBe(0);
  });
});

describe("removeDocFromDB", () => {
  it("supprime uniquement le document ciblé", async () => {
    await saveDocToDB(reference({ id: "doc-1" }));
    await saveDocToDB(reference({ id: "doc-2" }));

    await removeDocFromDB("doc-1");

    const loaded = await loadCorpusFromDB();
    expect(loaded.map((d) => d.id)).toEqual(["doc-2"]);
  });

  it("ignore un identifiant inconnu", async () => {
    await saveDocToDB(reference());
    await expect(removeDocFromDB("inconnu")).resolves.toBeUndefined();
    await expect(getCorpusDBSize()).resolves.toBe(1);
  });
});

describe("clearCorpusDB / getCorpusDBSize", () => {
  it("vide la base et compte les documents restants", async () => {
    await saveDocToDB(reference({ id: "doc-1" }));
    await saveDocToDB(reference({ id: "doc-2" }));
    await expect(getCorpusDBSize()).resolves.toBe(2);

    await clearCorpusDB();

    await expect(getCorpusDBSize()).resolves.toBe(0);
    await expect(loadCorpusFromDB()).resolves.toEqual([]);
  });
});
