/**
 * UR-006 — Scientific Registry comprehensive tests.
 *
 * Tests for initialization, validation, threshold validation,
 * metric summary, version history, threshold versioning, and pattern counts.
 */
import { describe, it, expect } from "vitest";
import {
  scientificRegistry,
} from "../scientificRegistry";
import type {
  ThresholdValidationResult,
} from "../scientificRegistry";

describe("UR-006 — ScientificRegistry comprehensive", () => {
  // ── 1. Initialization tests ──────────────────────────────────────────

  describe("Initialization", () => {
    it("initializes with all 26 modules (coverage report)", () => {
      const report = scientificRegistry.getCoverageReport();
      expect(report.trackedModules).toBe(26);
    });

    it("has 100% coverage (all KNOWN_MODULE_IDS tracked)", () => {
      const report = scientificRegistry.getCoverageReport();
      expect(report.coverage).toBe(1.0);
      expect(report.missingModules).toEqual([]);
    });

    it("has size at least 20 (one version per module)", () => {
      expect(scientificRegistry.size()).toBeGreaterThanOrEqual(20);
    });

    it("records pattern counts for both 'fr' and 'en'", () => {
      const history = scientificRegistry.getPatternCountHistory();
      const langs = new Set(history.map((h) => h.language));
      expect(langs.has("fr")).toBe(true);
      expect(langs.has("en")).toBe(true);
    });
  });

  // ── 2. Validation tests ─────────────────────────────────────────────

  describe("validate()", () => {
    const currentEntry = scientificRegistry.getCurrent("burstiness")!;

    it("returns valid with delta 0 when value equals current", () => {
      const result = scientificRegistry.validate("burstiness", currentEntry.value);
      expect(result.valid).toBe(true);
      expect(result.delta).toBe(0);
      expect(result.severity).toBe("none");
      expect(result.direction).toBe("neutral");
    });

    it("returns valid (minor severity) when delta < 5%", () => {
      const result = scientificRegistry.validate(
        "burstiness",
        currentEntry.value * 1.04,
      );
      expect(result.valid).toBe(true);
      expect(result.severity).toBe("minor");
      expect(result.direction).toBe("increase");
      expect(result.delta).toBeCloseTo(0.04, 2);
    });

    it("returns invalid (moderate severity) when delta in [5%, 10%)", () => {
      const result = scientificRegistry.validate(
        "burstiness",
        currentEntry.value * 1.07,
      );
      expect(result.valid).toBe(false);
      expect(result.severity).toBe("moderate");
      expect(result.direction).toBe("increase");
    });

    it("returns invalid (major severity) when delta >= 10%", () => {
      const result = scientificRegistry.validate(
        "burstiness",
        currentEntry.value * 2,
      );
      expect(result.valid).toBe(false);
      expect(result.severity).toBe("major");
      expect(result.direction).toBe("increase");
    });

    it("returns valid (auto-valid) for unknown metric", () => {
      const result = scientificRegistry.validate("unknown_metric", 50);
      expect(result.valid).toBe(true);
      expect(result.delta).toBe(0);
      expect(result.severity).toBe("none");
      expect(result.currentVersion).toBe("");
    });
  });

  // ── 3. Threshold validation tests ────────────────────────────────────

  describe("validateAllThresholds()", () => {
    let results: ThresholdValidationResult[];

    it("returns an array", () => {
      results = scientificRegistry.validateAllThresholds();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it("all core scoring modules have valid weights (0.01–0.25)", () => {
      const coreModules = ["burstiness", "perfection", "voice", "transition"];
      for (const modId of coreModules) {
        const r = results.find((r) => r.metricId === modId);
        expect(r, `Core module "${modId}" should be in results`).toBeDefined();
        expect(r!.valid, `Core module "${modId}" weight ${r!.delta} should be valid`).toBe(true);
        expect(r!.expectedMin).toBe(0.01);
        expect(r!.expectedMax).toBe(0.25);
      }
    });

    it("observation-only modules have weight 0 and severity none", () => {
      const obsModules = ["paragraphBalance", "entropy", "compressionRatio", "styleStability", "identityConfidence", "styleDrift", "structuralRichness", "degeneration", "retrievalComposition"];
      for (const modId of obsModules) {
        const r = results.find((r) => r.metricId === modId);
        expect(r, `Observation module "${modId}" should be in results`).toBeDefined();
        expect(r!.expectedMin).toBe(0);
        expect(r!.expectedMax).toBe(0);
        expect(r!.valid, `Observation module "${modId}" should have weight 0`).toBe(true);
        expect(r!.severity).toBe("none");
      }
    });

    it("observational modules (paragraphBalance, entropy, compressionRatio) have weight 0", () => {
      const obsModules = ["paragraphBalance", "entropy", "compressionRatio"];
      for (const modId of obsModules) {
        const r = results.find((r) => r.metricId === modId);
        expect(r, `Observational module "${modId}" should be in results`).toBeDefined();
        expect(r!.expectedMin).toBe(0);
        expect(r!.expectedMax).toBe(0);
        expect(r!.valid, `Observational module "${modId}" should have weight 0`).toBe(true);
      }
    });

    it("no anomalies for well-configured metrics", () => {
      const anomalies = scientificRegistry.getAnomalies();
      expect(anomalies).toEqual([]);
    });
  });

  // ── 4. Summary tests ────────────────────────────────────────────────

  describe("getMetricSummary()", () => {
    it("returns correct structure", () => {
      const summary = scientificRegistry.getMetricSummary();
      expect(summary).toHaveProperty("totalMetrics");
      expect(summary).toHaveProperty("totalVersions");
      expect(summary).toHaveProperty("averageVersionsPerMetric");
      expect(summary).toHaveProperty("latestVersion");
      expect(summary).toHaveProperty("sources");
      expect(summary).toHaveProperty("anomalies");

      expect(typeof summary.totalMetrics).toBe("number");
      expect(typeof summary.totalVersions).toBe("number");
      expect(typeof summary.averageVersionsPerMetric).toBe("number");
      expect(typeof summary.latestVersion).toBe("string");
      expect(typeof summary.sources).toBe("object");
      expect(Array.isArray(summary.anomalies)).toBe(true);
    });

    it("totalMetrics matches coverage report", () => {
      const summary = scientificRegistry.getMetricSummary();
      const report = scientificRegistry.getCoverageReport();
      expect(summary.totalMetrics).toBeGreaterThanOrEqual(report.trackedModules);
    });

    it("sources include 'calibrated'", () => {
      const summary = scientificRegistry.getMetricSummary();
      expect(summary.sources).toHaveProperty("calibrated");
      expect(summary.sources["calibrated"]).toBeGreaterThanOrEqual(26);
    });
  });

  // ── 5. Version history tests ─────────────────────────────────────────

  describe("Version history", () => {
    it("getHistory('burstiness') returns at least one entry", () => {
      const history = scientificRegistry.getHistory("burstiness");
      expect(history.length).toBeGreaterThanOrEqual(1);
      expect(history[0].metricId).toBe("burstiness");
    });

    it("getCurrent('burstiness') returns the latest entry", () => {
      const current = scientificRegistry.getCurrent("burstiness");
      expect(current).not.toBeNull();
      expect(current!.metricId).toBe("burstiness");
      expect(current!.version).toBe("2026.07.1");
      expect(typeof current!.value).toBe("number");
    });

    it("getRationale('burstiness') returns a non-empty string", () => {
      const rationale = scientificRegistry.getRationale("burstiness");
      expect(typeof rationale).toBe("string");
      expect(rationale.length).toBeGreaterThan(0);
    });
  });

  // ── 6. Threshold versioning tests ────────────────────────────────────

  describe("Threshold versioning", () => {
    it("registerThreshold() adds to history", () => {
      scientificRegistry.registerThreshold({
        patternId: "test-pattern",
        field: "threshold",
        oldValue: 0.3,
        newValue: 0.5,
        version: "2026.07.3",
        timestamp: "2026-07-20T12:00:00Z",
        rationale: "UR-006 test threshold change.",
      });

      const history = scientificRegistry.getThresholdHistory("test-pattern");
      expect(history.length).toBeGreaterThanOrEqual(1);

      const latest = history[history.length - 1];
      expect(latest.patternId).toBe("test-pattern");
      expect(latest.field).toBe("threshold");
      expect(latest.oldValue).toBe(0.3);
      expect(latest.newValue).toBe(0.5);
    });

    it("getThresholdHistory('test-pattern') returns the recorded entry", () => {
      const history = scientificRegistry.getThresholdHistory("test-pattern");
      const found = history.some((h) => h.patternId === "test-pattern");
      expect(found).toBe(true);
    });
  });

  // ── 7. Pattern count tests ───────────────────────────────────────────

  describe("Pattern counts", () => {
    it("returns at least 2 entries per language", () => {
      const history = scientificRegistry.getPatternCountHistory();
      const frEntries = history.filter((h) => h.language === "fr");
      const enEntries = history.filter((h) => h.language === "en");
      expect(frEntries.length).toBeGreaterThanOrEqual(2);
      expect(enEntries.length).toBeGreaterThanOrEqual(2);
    });

    it("entries are in chronological order", () => {
      const history = scientificRegistry.getPatternCountHistory();
      for (let i = 1; i < history.length; i++) {
        expect(history[i].timestamp >= history[i - 1].timestamp).toBe(true);
      }
    });
  });
});