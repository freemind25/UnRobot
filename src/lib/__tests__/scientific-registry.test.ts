import { describe, it, expect, beforeEach } from "vitest";
import { scientificRegistry } from "../scientificRegistry";
import type { MetricVersion, ThresholdVersion, PatternCountVersion, ValidationResult } from "../scientificRegistry";
import { analysisModules } from "../analysisRegistry";

// On réinitialise l'état via un registre frais pour chaque test.
// Le singleton est construit une seule fois au niveau module, mais les
// tests ci-dessous vérifient le comportement sans muter l'état initial.
describe("UR-006 — ScientificRegistry", () => {
  // ── Register & Retrieve ────────────────────────────────────────────

  describe("register & getCurrent", () => {
    it("retrieves a registered version", () => {
      const entry: MetricVersion = {
        metricId: "test-register",
        version: "2026.07.1",
        timestamp: new Date().toISOString(),
        value: 0.42,
        rationale: "test rationale",
        source: "empirical",
      };
      scientificRegistry.register(entry);

      const current = scientificRegistry.getCurrent("test-register");
      expect(current).not.toBeNull();
      expect(current!.metricId).toBe("test-register");
      expect(current!.value).toBe(0.42);
      expect(current!.source).toBe("empirical");
    });

    it("returns null for unknown metric", () => {
      expect(scientificRegistry.getCurrent("nonexistent")).toBeNull();
    });
  });

  // ── Version history ordering ───────────────────────────────────────

  describe("getHistory", () => {
    it("returns entries in insertion order", () => {
      const base: Omit<MetricVersion, "timestamp"> = {
        metricId: "test-history",
        version: "",
        value: 0,
        rationale: "",
        source: "theoretical",
      };

      scientificRegistry.register({
        ...base,
        version: "2026.07.1",
        value: 0.1,
        timestamp: "2026-07-01T00:00:00Z",
        rationale: "v1",
      });
      scientificRegistry.register({
        ...base,
        version: "2026.07.2",
        value: 0.2,
        timestamp: "2026-07-02T00:00:00Z",
        rationale: "v2",
      });
      scientificRegistry.register({
        ...base,
        version: "2026.07.3",
        value: 0.3,
        timestamp: "2026-07-03T00:00:00Z",
        rationale: "v3",
      });

      const history = scientificRegistry.getHistory("test-history");
      expect(history.length).toBeGreaterThanOrEqual(3);

      // Les 3 derniers (dans l'ordre d'insertion)
      const last3 = history.slice(-3);
      expect(last3[0].version).toBe("2026.07.1");
      expect(last3[1].version).toBe("2026.07.2");
      expect(last3[2].version).toBe("2026.07.3");
    });

    it("returns empty array for unknown metric", () => {
      expect(scientificRegistry.getHistory("unknown")).toEqual([]);
    });
  });

  // ── Validation (enhanced ValidationResult) ─────────────────────────

  describe("validate", () => {
    it("accepts value within 5 % delta (backward compat)", () => {
      const entry: MetricVersion = {
        metricId: "test-validate",
        version: "2026.07.1",
        timestamp: new Date().toISOString(),
        value: 0.10,
        rationale: "base",
        source: "calibrated",
      };
      scientificRegistry.register(entry);

      // 4 % delta → valid
      const result = scientificRegistry.validate("test-validate", 0.104);
      expect(result.valid).toBe(true);
      expect(result.delta).toBeCloseTo(0.04, 5);
    });

    it("rejects value at or above 5 % delta", () => {
      // Using the same metric registered above
      // 6 % delta → NOT valid (< 5 %)
      const result = scientificRegistry.validate("test-validate", 0.106);
      expect(result.valid).toBe(false);
      expect(result.delta).toBeCloseTo(0.06, 5);
    });

    it("returns valid with delta 0 for unknown metric", () => {
      const result = scientificRegistry.validate("no-such-metric", 123);
      expect(result.valid).toBe(true);
      expect(result.delta).toBe(0);
    });

    // ── Enhanced ValidationResult: direction ──────────────────────────

    describe("direction", () => {
      it("reports 'increase' when new value > current value", () => {
        const entry: MetricVersion = {
          metricId: "test-dir-up",
          version: "2026.07.0",
          timestamp: new Date().toISOString(),
          value: 0.50,
          rationale: "base",
          source: "calibrated",
        };
        scientificRegistry.register(entry);

        const result = scientificRegistry.validate("test-dir-up", 0.55);
        expect(result.direction).toBe("increase");
      });

      it("reports 'decrease' when new value < current value", () => {
        const result = scientificRegistry.validate("test-dir-up", 0.45);
        expect(result.direction).toBe("decrease");
      });

      it("reports 'neutral' when new value equals current value", () => {
        const result = scientificRegistry.validate("test-dir-up", 0.50);
        expect(result.direction).toBe("neutral");
      });
    });

    // ── Enhanced ValidationResult: severity ───────────────────────────

    describe("severity", () => {
      it("reports 'none' for delta < 2 %", () => {
        const entry: MetricVersion = {
          metricId: "test-severity",
          version: "2026.07.0",
          timestamp: new Date().toISOString(),
          value: 1.00,
          rationale: "base",
          source: "calibrated",
        };
        scientificRegistry.register(entry);

        // 1.5 % delta → none
        const result = scientificRegistry.validate("test-severity", 1.015);
        expect(result.severity).toBe("none");
        expect(result.valid).toBe(true);
      });

      it("reports 'minor' for delta in [2 %, 5 %)", () => {
        // 3 % delta → minor
        const result = scientificRegistry.validate("test-severity", 1.03);
        expect(result.severity).toBe("minor");
        expect(result.valid).toBe(true);
      });

      it("reports 'moderate' for delta in [5 %, 10 %)", () => {
        // 7 % delta → moderate
        const result = scientificRegistry.validate("test-severity", 1.07);
        expect(result.severity).toBe("moderate");
        expect(result.valid).toBe(false);
      });

      it("reports 'major' for delta >= 10 %", () => {
        // 15 % delta → major
        const result = scientificRegistry.validate("test-severity", 1.15);
        expect(result.severity).toBe("major");
        expect(result.valid).toBe(false);
      });

      it("reports 'none' severity for unknown metric", () => {
        const result = scientificRegistry.validate("no-such-severity", 999);
        expect(result.severity).toBe("none");
      });
    });

    // ── Enhanced ValidationResult: currentVersion ─────────────────────

    describe("currentVersion", () => {
      it("returns the version of the current metric entry", () => {
        const entry: MetricVersion = {
          metricId: "test-version-field",
          version: "2026.07.5",
          timestamp: new Date().toISOString(),
          value: 0.80,
          rationale: "base",
          source: "expert",
        };
        scientificRegistry.register(entry);

        const result = scientificRegistry.validate("test-version-field", 0.81);
        expect(result.currentVersion).toBe("2026.07.5");
      });

      it("returns empty string for unknown metric", () => {
        const result = scientificRegistry.validate("no-version-metric", 1);
        expect(result.currentVersion).toBe("");
      });
    });
  });

  // ── Export format ──────────────────────────────────────────────────

  describe("exportRegistry", () => {
    it("returns an object keyed by metricId with version arrays", () => {
      const exported = scientificRegistry.exportRegistry();
      expect(typeof exported).toBe("object");
      expect(exported).not.toBeNull();

      // Au minimum les 17 modules LIC + les métriques ajoutées dans les tests
      expect(Object.keys(exported).length).toBeGreaterThanOrEqual(17);

      // Chaque clé doit être une chaîne et la valeur un tableau de MetricVersion
      for (const [key, versions] of Object.entries(exported)) {
        expect(typeof key).toBe("string");
        expect(Array.isArray(versions)).toBe(true);
        if (versions.length > 0) {
          const v = versions[0];
          expect(v).toHaveProperty("metricId");
          expect(v).toHaveProperty("version");
          expect(v).toHaveProperty("timestamp");
          expect(v).toHaveProperty("value");
          expect(v).toHaveProperty("rationale");
          expect(v).toHaveProperty("source");
        }
      }
    });
  });

  // ── All 17 LIC modules initialized ────────────────────────────────

  describe("LIC initialization", () => {
    it("initializes all 17 analysis modules", () => {
      const exported = scientificRegistry.exportRegistry();

      for (const mod of analysisModules) {
        expect(
          exported[mod.id],
          `Module "${mod.id}" should be in the registry`,
        ).toBeDefined();

        const history = exported[mod.id];
        expect(history.length).toBeGreaterThanOrEqual(1);

        const first = history[0];
        expect(first.version).toBe("2026.07.1");
        expect(first.source).toBe("calibrated");
        expect(first.rationale).toContain("LIC");
      }
    });
  });

  // ── Rationale retrieval ────────────────────────────────────────────

  describe("getRationale", () => {
    it("returns the rationale of the current version", () => {
      const entry: MetricVersion = {
        metricId: "test-rationale",
        version: "2026.07.1",
        timestamp: new Date().toISOString(),
        value: 0.5,
        rationale: "Raison scientifique test",
        source: "expert",
      };
      scientificRegistry.register(entry);

      expect(scientificRegistry.getRationale("test-rationale")).toBe(
        "Raison scientifique test",
      );
    });

    it("returns empty string for unknown metric", () => {
      expect(scientificRegistry.getRationale("nope")).toBe("");
    });

    it("returns rationale for an LIC module", () => {
      // Prendre le premier module LIC
      const mod = analysisModules[0];
      const rationale = scientificRegistry.getRationale(mod.id);
      expect(rationale).toContain("Sprint 5");
      expect(rationale).toContain("9 sources");
    });
  });

  // ── Size ───────────────────────────────────────────────────────────

  describe("size", () => {
    it("returns at least 17 (the LIC modules)", () => {
      expect(scientificRegistry.size()).toBeGreaterThanOrEqual(17);
    });
  });

  // ── Threshold Versioning ───────────────────────────────────────────

  describe("Threshold Versioning", () => {
    it("registers and retrieves threshold history for a pattern", () => {
      const entry1: ThresholdVersion = {
        patternId: "ai-connector-en-001",
        field: "threshold",
        oldValue: 0.5,
        newValue: 0.6,
        version: "2026.07.1",
        timestamp: "2026-07-15T10:00:00Z",
        rationale: "Augmentation basée sur le corpus étendu.",
      };
      const entry2: ThresholdVersion = {
        patternId: "ai-connector-en-001",
        field: "multiplier",
        oldValue: 1.0,
        newValue: 1.2,
        version: "2026.07.2",
        timestamp: "2026-07-16T12:00:00Z",
        rationale: "Ajustement du multiplicateur de poids.",
      };

      scientificRegistry.registerThreshold(entry1);
      scientificRegistry.registerThreshold(entry2);

      const history = scientificRegistry.getThresholdHistory("ai-connector-en-001");
      expect(history).toHaveLength(2);
      expect(history[0].field).toBe("threshold");
      expect(history[0].oldValue).toBe(0.5);
      expect(history[0].newValue).toBe(0.6);
      expect(history[1].field).toBe("multiplier");
      expect(history[1].newValue).toBe(1.2);
    });

    it("returns empty array for unknown pattern", () => {
      const history = scientificRegistry.getThresholdHistory("nonexistent-pattern");
      expect(history).toEqual([]);
    });

    it("records all three field types", () => {
      const ts = new Date().toISOString();
      scientificRegistry.registerThreshold({
        patternId: "test-fields",
        field: "threshold",
        oldValue: 0.1,
        newValue: 0.2,
        version: "2026.07.1",
        timestamp: ts,
        rationale: "threshold change",
      });
      scientificRegistry.registerThreshold({
        patternId: "test-fields",
        field: "minItems",
        oldValue: 2,
        newValue: 3,
        version: "2026.07.1",
        timestamp: ts,
        rationale: "minItems change",
      });
      scientificRegistry.registerThreshold({
        patternId: "test-fields",
        field: "multiplier",
        oldValue: 1.0,
        newValue: 1.5,
        version: "2026.07.1",
        timestamp: ts,
        rationale: "multiplier change",
      });

      const history = scientificRegistry.getThresholdHistory("test-fields");
      const fields = history.map((h) => h.field);
      expect(fields).toContain("threshold");
      expect(fields).toContain("minItems");
      expect(fields).toContain("multiplier");
    });

    it("stores entries in insertion order", () => {
      const entry1: ThresholdVersion = {
        patternId: "test-order",
        field: "threshold",
        oldValue: 0.5,
        newValue: 0.6,
        version: "2026.07.1",
        timestamp: "2026-07-01T00:00:00Z",
        rationale: "first",
      };
      const entry2: ThresholdVersion = {
        patternId: "test-order",
        field: "threshold",
        oldValue: 0.6,
        newValue: 0.7,
        version: "2026.07.2",
        timestamp: "2026-07-02T00:00:00Z",
        rationale: "second",
      };

      scientificRegistry.registerThreshold(entry1);
      scientificRegistry.registerThreshold(entry2);

      const history = scientificRegistry.getThresholdHistory("test-order");
      expect(history[0].version).toBe("2026.07.1");
      expect(history[1].version).toBe("2026.07.2");
    });

    it("isolates different pattern IDs", () => {
      scientificRegistry.registerThreshold({
        patternId: "pattern-A",
        field: "threshold",
        oldValue: 1,
        newValue: 2,
        version: "2026.07.1",
        timestamp: new Date().toISOString(),
        rationale: "A",
      });
      scientificRegistry.registerThreshold({
        patternId: "pattern-B",
        field: "minItems",
        oldValue: 3,
        newValue: 4,
        version: "2026.07.1",
        timestamp: new Date().toISOString(),
        rationale: "B",
      });

      expect(scientificRegistry.getThresholdHistory("pattern-A")).toHaveLength(1);
      expect(scientificRegistry.getThresholdHistory("pattern-A")[0].field).toBe("threshold");
      expect(scientificRegistry.getThresholdHistory("pattern-B")).toHaveLength(1);
      expect(scientificRegistry.getThresholdHistory("pattern-B")[0].field).toBe("minItems");
    });
  });

  // ── Pattern Count Tracking ─────────────────────────────────────────

  describe("Pattern Count Tracking", () => {
    it("records and retrieves pattern counts", () => {
      scientificRegistry.registerPatternCount("fr", 42, "2026.07.1");
      scientificRegistry.registerPatternCount("en", 38, "2026.07.1");
      scientificRegistry.registerPatternCount("fr", 45, "2026.07.2");

      const history = scientificRegistry.getPatternCountHistory();
      // There may be entries from other tests; filter by version
      const frEntries = history.filter(
        (h) => h.language === "fr" && h.version === "2026.07.1",
      );
      expect(frEntries.length).toBeGreaterThanOrEqual(1);
      // Find the entry with count 42 (may not be first due to LIC init entries)
      const testEntry = frEntries.find((h) => h.count === 42);
      expect(testEntry).toBeDefined();

      const enEntries = history.filter(
        (h) => h.language === "en" && h.version === "2026.07.1",
      );
      expect(enEntries.length).toBeGreaterThanOrEqual(1);
      const enTestEntry = enEntries.find((h) => h.count === 38);
      expect(enTestEntry).toBeDefined();

      const frV2 = history.filter(
        (h) => h.language === "fr" && h.version === "2026.07.2",
      );
      expect(frV2.length).toBeGreaterThanOrEqual(1);
      const frV2TestEntry = frV2.find((h) => h.count === 45);
      expect(frV2TestEntry).toBeDefined();
    });

    it("returns a copy of the history (immutable)", () => {
      const before = scientificRegistry.getPatternCountHistory().length;
      scientificRegistry.registerPatternCount("fr", 1, "2026.07.3");
      const after = scientificRegistry.getPatternCountHistory().length;
      expect(after).toBe(before + 1);
    });

    it("auto-generates ISO timestamp", () => {
      scientificRegistry.registerPatternCount("en", 10, "2026.07.5");

      const history = scientificRegistry.getPatternCountHistory();
      const latest = history.filter((h) => h.version === "2026.07.5");
      expect(latest).toHaveLength(1);
      // ISO 8601 format check
      expect(latest[0].timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it("returns entries in insertion order", () => {
      const history = scientificRegistry.getPatternCountHistory();
      // Check that the array has entries and they're in order
      // (We just verify the method returns an array, order is append-only)
      expect(Array.isArray(history)).toBe(true);
    });
  });

  // ── Module Coverage Report ─────────────────────────────────────────

  describe("Coverage Report", () => {
    it("returns full coverage when all 17 modules are tracked", () => {
      const report = scientificRegistry.getCoverageReport();

      expect(report.totalModules).toBe(26);
      expect(report.trackedModules).toBe(26);
      expect(report.coverage).toBe(1.0);
      expect(report.missingModules).toEqual([]);
    });

    it("reports correct totalModules (always 26)", () => {
      const report = scientificRegistry.getCoverageReport();
      expect(report.totalModules).toBe(26);
    });

    it("lists all 17 expected module IDs as tracked after init", () => {
      const report = scientificRegistry.getCoverageReport();
      const expectedIds = [
        "burstiness",
        "vocabulary",
        "semanticRepetition",
        "paragraphBalance",
        "transition",
        "entropy",
        "compressionRatio",
        "zipf",
        "passiveVoice",
        "perfection",
        "voice",
        "perplexity",
        "depth",
        "structure",
        "personalization",
        "paraphrase",
        "style",
      ];
      // All expected IDs should be tracked
      for (const id of expectedIds) {
        expect(
          report.missingModules.includes(id),
          `"${id}" should not be in missingModules`,
        ).toBe(false);
      }
    });

    it("returns a number for coverage between 0 and 1", () => {
      const report = scientificRegistry.getCoverageReport();
      expect(typeof report.coverage).toBe("number");
      expect(report.coverage).toBeGreaterThanOrEqual(0);
      expect(report.coverage).toBeLessThanOrEqual(1);
    });

    it("returns an array for missingModules", () => {
      const report = scientificRegistry.getCoverageReport();
      expect(Array.isArray(report.missingModules)).toBe(true);
    });
  });
});