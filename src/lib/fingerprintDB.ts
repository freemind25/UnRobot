// ── UnRobot Fingerprint Database ──────────────────────────────────────────
// Persistent storage of linguistic profiles using IndexedDB.
// Database: unrobot-fingerprints v1 | Store: fingerprints (keyPath: id)
// Indices: createdAt, tags (multiEntry)

const DB_NAME = "unrobot-fingerprints";
const DB_VERSION = 1;
const STORE_NAME = "fingerprints";

export interface StoredFingerprint {
  id: string; // crypto.randomUUID()
  label: string; // User-given name (e.g. "Mon style", "Chapitre 3")
  tags: string[]; // e.g. ["academic", "fr"]
  language: "fr" | "en" | "mixte";
  fingerprint: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  };
  fullMetrics?: {
    // Optional: store all 17 LIC metric scores
    [metricId: string]: number;
  };
  textLength: number; // Character count of source text
  sentenceCount: number;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

function withRetry<T>(fn: () => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = fn();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      console.warn("[fingerprintDB] IndexedDB error:", req.error);
      reject(req.error);
    };
  });
}

export const fingerprintDB = {
  // ── Open / ensure schema ─────────────────────────────────────────────
  async open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt", { unique: false });
          store.createIndex("tags", "tags", { unique: false, multiEntry: true });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.warn("[fingerprintDB] Failed to open database:", request.error);
        reject(request.error);
      };
    });
  },

  // ── Save a new fingerprint ───────────────────────────────────────────
  async save(
    fp: Omit<StoredFingerprint, "id" | "createdAt" | "updatedAt">,
  ): Promise<StoredFingerprint> {
    try {
      const db = await this.open();
      const now = new Date().toISOString();
      const stored: StoredFingerprint = {
        ...fp,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      await withRetry(() => db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).add(stored));
      db.close();
      return stored;
    } catch (err) {
      console.warn("[fingerprintDB] save() failed:", err);
      throw err;
    }
  },

  // ── Update an existing fingerprint ───────────────────────────────────
  async update(id: string, updates: Partial<StoredFingerprint>): Promise<void> {
    try {
      const db = await this.open();
      const existing = await this.get(id);
      if (!existing) {
        db.close();
        return;
      }
      const updated: StoredFingerprint = {
        ...existing,
        ...updates,
        id, // prevent id mutation
        createdAt: existing.createdAt, // prevent createdAt mutation
        updatedAt: new Date().toISOString(),
      };
      await withRetry(() => db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(updated));
      db.close();
    } catch (err) {
      console.warn("[fingerprintDB] update() failed:", err);
    }
  },

  // ── Get single fingerprint ───────────────────────────────────────────
  async get(id: string): Promise<StoredFingerprint | undefined> {
    try {
      const db = await this.open();
      const result = await withRetry<StoredFingerprint | undefined>(() =>
        db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id),
      );
      db.close();
      return result;
    } catch (err) {
      console.warn("[fingerprintDB] get() failed:", err);
      return undefined;
    }
  },

  // ── Get all fingerprints, sorted by createdAt descending ─────────────
  async getAll(): Promise<StoredFingerprint[]> {
    try {
      const db = await this.open();
      const index = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).index("createdAt");
      const results = await withRetry<StoredFingerprint[]>(() => index.getAll());
      db.close();
      // Sort descending (most recent first)
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return results;
    } catch (err) {
      console.warn("[fingerprintDB] getAll() failed:", err);
      return [];
    }
  },

  // ── Delete a fingerprint ─────────────────────────────────────────────
  async delete(id: string): Promise<void> {
    try {
      const db = await this.open();
      await withRetry(() => db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(id));
      db.close();
    } catch (err) {
      console.warn("[fingerprintDB] delete() failed:", err);
    }
  },

  // ── Clear all fingerprints ───────────────────────────────────────────
  async clear(): Promise<void> {
    try {
      const db = await this.open();
      await withRetry(() => db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).clear());
      db.close();
    } catch (err) {
      console.warn("[fingerprintDB] clear() failed:", err);
    }
  },

  // ── Get most recent fingerprint ──────────────────────────────────────
  async getLatest(): Promise<StoredFingerprint | undefined> {
    try {
      const all = await this.getAll();
      return all[0] ?? undefined;
    } catch (err) {
      console.warn("[fingerprintDB] getLatest() failed:", err);
      return undefined;
    }
  },

  // ── Get fingerprints by tag (uses the multiEntry index) ──────────────
  async getByTag(tag: string): Promise<StoredFingerprint[]> {
    try {
      const db = await this.open();
      const index = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).index("tags");
      const results = await withRetry<StoredFingerprint[]>(() => index.getAll(tag));
      db.close();
      // Sort descending
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return results;
    } catch (err) {
      console.warn("[fingerprintDB] getByTag() failed:", err);
      return [];
    }
  },

  // ── Compute aggregate stats ──────────────────────────────────────────
  async getStats(): Promise<{
    total: number;
    languages: Record<string, number>;
    avgSentenceLength: number;
  }> {
    const empty = { total: 0, languages: {} as Record<string, number>, avgSentenceLength: 0 };
    try {
      const all = await this.getAll();
      if (all.length === 0) return empty;

      const languages: Record<string, number> = {};
      let totalSentenceLength = 0;

      for (const fp of all) {
        languages[fp.language] = (languages[fp.language] || 0) + 1;
        totalSentenceLength += fp.fingerprint.sentenceLength;
      }

      return {
        total: all.length,
        languages,
        avgSentenceLength: Math.round((totalSentenceLength / all.length) * 10) / 10,
      };
    } catch (err) {
      console.warn("[fingerprintDB] getStats() failed:", err);
      return empty;
    }
  },
};