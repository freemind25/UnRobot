import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  saveModelToIDB,
  loadModelsFromIDB,
  deleteModelFromIDB,
  saveDatasetToIDB,
  loadDatasetFromIDB,
  listDatasetsFromIDB,
} from "../pipeline";
import type { CustomModel, LabeledText } from "../types";

type Row = Record<string, unknown>;

function installFakeIndexedDB(mode: "ok" | "failing-open" | "failing-ops" = "ok") {
  const stores = new Map<string, Map<string, Row>>();
  const failingOps = mode === "failing-ops";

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
      const tx: Record<string, unknown> = { error: new Error("IDB transaction failed") };
      const commit = () =>
        queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
      const fail = () =>
        queueMicrotask(() => (tx.onerror as (() => void) | undefined)?.());

      tx.objectStore = () => ({
        put: (row: Row) => {
          if (!failingOps) store.set(row.id as string, row);
          if (failingOps) fail(); else commit();
        },
        delete: (id: string) => {
          if (!failingOps) store.delete(id);
          if (failingOps) fail(); else commit();
        },
        clear: () => {
          if (!failingOps) store.clear();
          if (failingOps) fail(); else commit();
        },
        getAll: () => {
          const req: Record<string, unknown> = failingOps
            ? { result: undefined, error: new Error("IDB request failed") }
            : { result: [...store.values()] };
          queueMicrotask(() => {
            if (failingOps) (req.onerror as (() => void) | undefined)?.call(req);
            else (req.onsuccess as (() => void) | undefined)?.call(req);
          });
          return req;
        },
        get: (id: string) => {
          const req: Record<string, unknown> = failingOps
            ? { result: undefined, error: new Error("IDB request failed") }
            : { result: store.get(id) };
          queueMicrotask(() => {
            if (failingOps) (req.onerror as (() => void) | undefined)?.call(req);
            else (req.onsuccess as (() => void) | undefined)?.call(req);
          });
          return req;
        },
        count: () => {
          const req: Record<string, unknown> = failingOps
            ? { result: undefined, error: new Error("IDB request failed") }
            : { result: store.size };
          queueMicrotask(() => {
            if (failingOps) (req.onerror as (() => void) | undefined)?.call(req);
            else (req.onsuccess as (() => void) | undefined)?.call(req);
          });
          return req;
        },
      });
      return tx;
    },
  };

  const open = () => {
    if (mode === "failing-open") {
      const req: Record<string, unknown> = { result: undefined, error: new Error("IDB open failed") };
      queueMicrotask(() => (req.onerror as (() => void) | undefined)?.call(req));
      return req;
    }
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

function model(overrides: Partial<CustomModel> = {}): CustomModel {
  return {
    id: "m-1",
    name: "Modèle test",
    version: "2.0.0",
    createdAt: "2026-01-01T00:00:00.000Z",
    sampleCount: 4,
    trainAccuracy: 1,
    valAccuracy: 1,
    weightsBase64: "AAAA",
    architecture: [2, 2, 1],
    ...overrides,
  };
}

function dataset(overrides: Partial<{ id: string; name: string; samples: LabeledText[]; createdAt: string; updatedAt: string }> = {}) {
  return {
    id: "d-1",
    name: "Dataset test",
    samples: [{ text: "bonjour", label: "human" as const, addedAt: "2026-01-01T00:00:00.000Z" }],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  installFakeIndexedDB();
});

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe("pipeline IDB — modèles", () => {
  it("sauvegarde et relit un modèle", async () => {
    await saveModelToIDB(model());
    const loaded = await loadModelsFromIDB();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe("m-1");
    expect(loaded[0].name).toBe("Modèle test");
  });

  it("remplace un modèle existant", async () => {
    await saveModelToIDB(model({ name: "v1" }));
    await saveModelToIDB(model({ name: "v2" }));
    const loaded = await loadModelsFromIDB();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe("v2");
  });

  it("renvoie [] quand la base est vide", async () => {
    await expect(loadModelsFromIDB()).resolves.toEqual([]);
  });

  it("supprime un modèle", async () => {
    await saveModelToIDB(model({ id: "m-1" }));
    await saveModelToIDB(model({ id: "m-2" }));
    await deleteModelFromIDB("m-1");
    const loaded = await loadModelsFromIDB();
    expect(loaded.map((m) => m.id)).toEqual(["m-2"]);
  });

  it("ignore un id inconnu à la suppression", async () => {
    await saveModelToIDB(model());
    await expect(deleteModelFromIDB("inconnu")).resolves.toBeUndefined();
    const loaded = await loadModelsFromIDB();
    expect(loaded).toHaveLength(1);
  });

  it("rejette quand IndexedDB est absent (modèles)", async () => {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    await expect(saveModelToIDB(model())).rejects.toBeTruthy();
    await expect(loadModelsFromIDB()).rejects.toBeTruthy();
    await expect(deleteModelFromIDB("m-1")).rejects.toBeTruthy();
  });
});

describe("pipeline IDB — datasets", () => {
  it("sauvegarde et relit un dataset", async () => {
    await saveDatasetToIDB(dataset());
    const loaded = await loadDatasetFromIDB("d-1");
    expect(loaded).toBeDefined();
    expect(loaded!.id).toBe("d-1");
    expect(loaded!.name).toBe("Dataset test");
    expect(loaded!.samples).toHaveLength(1);
  });

  it("renvoie undefined pour un id inconnu", async () => {
    await expect(loadDatasetFromIDB("inconnu")).resolves.toBeUndefined();
  });

  it("liste tous les datasets", async () => {
    await saveDatasetToIDB(dataset({ id: "d-1" }));
    await saveDatasetToIDB(dataset({ id: "d-2", name: "second" }));
    const list = await listDatasetsFromIDB();
    expect(list).toHaveLength(2);
    expect(list.map((d) => d.id).sort()).toEqual(["d-1", "d-2"]);
  });

  it("renvoie [] quand aucun dataset", async () => {
    await expect(listDatasetsFromIDB()).resolves.toEqual([]);
  });

  it("rejette quand IndexedDB est absent (datasets)", async () => {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
    await expect(saveDatasetToIDB(dataset())).rejects.toBeTruthy();
    await expect(loadDatasetFromIDB("d-1")).rejects.toBeTruthy();
    await expect(listDatasetsFromIDB()).rejects.toBeTruthy();
  });
});

describe("pipeline IDB — onerror (IndexedDB défaillant)", () => {
  it("rejette à l'ouverture quand open échoue", async () => {
    installFakeIndexedDB("failing-open");
    await expect(saveModelToIDB(model())).rejects.toBeTruthy();
    await expect(loadModelsFromIDB()).rejects.toBeTruthy();
    await expect(deleteModelFromIDB("m-1")).rejects.toBeTruthy();
    await expect(saveDatasetToIDB(dataset())).rejects.toBeTruthy();
    await expect(loadDatasetFromIDB("d-1")).rejects.toBeTruthy();
    await expect(listDatasetsFromIDB()).rejects.toBeTruthy();
  });

  it("rejette sur erreur de transaction (modèles)", async () => {
    installFakeIndexedDB("failing-ops");
    await expect(saveModelToIDB(model())).rejects.toBeTruthy();
    await expect(loadModelsFromIDB()).rejects.toBeTruthy();
    await expect(deleteModelFromIDB("m-1")).rejects.toBeTruthy();
  });

  it("rejette sur erreur de transaction (datasets)", async () => {
    installFakeIndexedDB("failing-ops");
    await expect(saveDatasetToIDB(dataset())).rejects.toBeTruthy();
    await expect(loadDatasetFromIDB("d-1")).rejects.toBeTruthy();
    await expect(listDatasetsFromIDB()).rejects.toBeTruthy();
  });
});
