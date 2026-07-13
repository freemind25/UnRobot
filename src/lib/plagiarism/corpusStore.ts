/**
 * corpusStore.ts — Persistance du corpus plagiat dans IndexedDB.
 *
 * Inspiré du pattern wigolo "cache stays across sessions" :
 * le corpus est stocké en IndexedDB (comme le transfer/pipeline.ts le fait
 * pour les modèles custom) au lieu d'être perdu au rechargement.
 *
 * IndexedDB store : "unrobot-plagiarism" / "corpus"
 */

import type { ReferenceDocument } from "./types";

const DB_NAME = "unrobot-plagiarism";
const DB_VERSION = 1;
const STORE_NAME = "corpus";

// ── Types ──────────────────────────────────────────────────────────

/** Serialized form for IndexedDB (TypedArrays become regular arrays) */
interface StoredDoc {
  id: string;
  name: string;
  text: string;
  signature: number[];
  winnowFingerprint: number[];
  shingleCount: number;
  shingles4: string[];
  charNgrams: string[];
  tokens: string[];
  stemmedShingles3: string[];
  lang: string;
  addedAt: string;
}

// ── Internal ───────────────────────────────────────────────────────

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function toStored(doc: ReferenceDocument): StoredDoc {
  return {
    ...doc,
    signature: Array.from(doc.signature),
    winnowFingerprint: Array.from(doc.winnowFingerprint),
  };
}

function fromStored(s: StoredDoc): ReferenceDocument {
  return {
    ...s,
    signature: new Uint32Array(s.signature),
    winnowFingerprint: new Uint32Array(s.winnowFingerprint),
  };
}

// ── Public API ─────────────────────────────────────────────────────

/**
 * Charge tout le corpus depuis IndexedDB.
 * Retourne un tableau vide si la DB n'existe pas encore.
 */
export async function loadCorpusFromDB(): Promise<ReferenceDocument[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    return new Promise((resolve) => {
      req.onsuccess = () => {
        const stored: StoredDoc[] = req.result ?? [];
        resolve(stored.map(fromStored));
        db.close();
      };
      req.onerror = () => {
        resolve([]);
        db.close();
      };
    });
  } catch {
    // IndexedDB non disponible (ex: worker sans accès)
    return [];
  }
}

/**
 * Persiste un document dans IndexedDB (upsert).
 */
export async function saveDocToDB(doc: ReferenceDocument): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(toStored(doc));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  } catch { /* silent */ }
}

/**
 * Supprime un document du corpus IndexedDB.
 */
export async function removeDocFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    return new Promise((resolve) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); };
    });
  } catch { /* silent */ }
}

/**
 * Vide entièrement le corpus IndexedDB.
 */
export async function clearCorpusDB(): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    return new Promise((resolve) => {
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); };
    });
  } catch { /* silent */ }
}

/**
 * Retourne le nombre de documents dans le corpus IndexedDB.
 */
export async function getCorpusDBSize(): Promise<number> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).count();
    return new Promise((resolve) => {
      req.onsuccess = () => { db.close(); resolve(req.result); };
      req.onerror = () => { db.close(); resolve(0); };
    });
  } catch {
    return 0;
  }
}