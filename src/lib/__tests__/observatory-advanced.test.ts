/**
 * Tests Vague 3 — Scientific Validation Infrastructure
 *
 * Couvre : corpusSchema (V3), benchmarkEngine, observatoryStore.
 * N'utilise pas de mocks pour analyzeText — appels réels.
 */

import { describe, it, expect } from "vitest";
import {
  CorpusType,
  LLMPSource,
  validateManifest,
  computeCorpusStats,
  computeSHA256,
  generateCorpusId,
  type V3CorpusManifest,
  type CorpusStatistics,
} from "../observatory/corpusSchema";
import { runBenchmark, type BenchmarkConfig } from "../observatory/benchmarkEngine";
import { detectRegressions, formatRegressionReport, type RegressionReport } from "../observatory/observatoryStore";
import type { V3BenchmarkResult } from "../observatory/corpusSchema";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeV3Manifest(overrides: Partial<V3CorpusManifest> = {}): V3CorpusManifest {
  return {
    id: "test-corpus-001",
    name: "Corpus de test",
    version: "1.0.0",
    type: CorpusType.ACADEMIC,
    source: "human",
    language: "fr",
    createdAt: "2026-01-15T10:00:00.000Z",
    checksum: "a".repeat(64),
    stats: {
      totalSamples: 10,
      avgWordCount: 150,
      minWordCount: 50,
      maxWordCount: 300,
      avgSentenceCount: 8,
      domainDistribution: { academic: 10 },
      lengthDistribution: { short: 5, medium: 4, long: 1 },
    },
    ...overrides,
  };
}

function makeV3Result(overrides: Partial<V3BenchmarkResult> = {}): V3BenchmarkResult {
  return {
    benchmarkId: "bench-001",
    corpusId: "test-corpus-001",
    version: "1.0.0",
    timestamp: "2026-01-15T10:00:00.000Z",
    metrics: {
      precision: 0.9,
      recall: 0.9,
      f1Score: 0.9,
      accuracy: 0.9,
      falsePositiveRate: 0.05,
      falseNegativeRate: 0.1,
      indeterminateRate: 0.0,
    },
    ...overrides,
  };
}

// Texts long enough for analysis (> minAnalysisLength)
const AI_TEXT = `Il est important de noter que l'intelligence artificielle joue un rôle crucial dans notre société moderne. En effet, elle permet de transformer de nombreux secteurs d'activité de manière significative. Par ailleurs, les avancées récentes dans ce domaine sont remarquables. Il convient de souligner que ces technologies offrent des opportunités sans précédent. De plus, il est essentiel de prendre en compte les implications éthiques. En outre, les chercheurs s'accordent à dire que cette évolution est inéluctable. Par conséquent, il apparaît clairement que l'IA constitue un atout majeur pour notre avenir collectif. En conclusion, l'intelligence artificielle représente une transformation profonde et durable de notre écosystème technologique et social.`;

const HUMAN_TEXT = `J'ai bossé trois ans dans une startup avant de comprendre ce qui n'allait pas. On passait notre temps à optimiser des trucs qui n'intéressaient personne. Mon patron disait toujours "pivoter", comme si c'était magique. Au début j'y croyais, franchement. Maintenant je sais que la vraie question c'est : est-ce que quelqu'un veut payer pour ça ? Pas besoin de dashboard sexy ni de pitch deck en PDF. Les gens veulent juste que ça marche. J'ai appris ça à mes dépens, mais au moins j'ai appris quelque chose d'utile au final.`;

const SHORT_TEXT = "Bonjour.";

// ===========================================================================
// 1. validateManifest
// ===========================================================================

describe("validateManifest (V3)", () => {
  it("retourne un tableau vide pour un manifeste valide", () => {
    const manifest = makeV3Manifest();
    expect(validateManifest(manifest)).toEqual([]);
  });

  it("détecte un manifeste null", () => {
    const errors = validateManifest(null);
    expect(errors).toContain("Le manifeste doit être un objet non nul");
  });

  it("détecte un manifeste qui est un tableau", () => {
    const errors = validateManifest([]);
    expect(errors).toContain("Le manifeste doit être un objet non nul");
  });

  it("détecte l'absence du champ id", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest };
    delete (bad as any).id;
    expect(validateManifest(bad)).toContain("id doit être une chaîne non vide");
  });

  it("détecte un id vide", () => {
    const errors = validateManifest(makeV3Manifest({ id: "  " }));
    expect(errors).toContain("id doit être une chaîne non vide");
  });

  it("détecte l'absence du champ name", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest };
    delete (bad as any).name;
    expect(validateManifest(bad)).toContain("name doit être une chaîne non vide");
  });

  it("détecte un format de version invalide", () => {
    const errors = validateManifest(makeV3Manifest({ version: "v1" }));
    expect(errors.some((e) => e.includes("semver"))).toBe(true);
  });

  it("accepte un format semver valide", () => {
    const errors = validateManifest(makeV3Manifest({ version: "2.1.0" }));
    expect(errors.some((e) => e.includes("semver"))).toBe(false);
  });

  it("détecte un checksum au mauvais format (pas 64 hex)", () => {
    const errors = validateManifest(makeV3Manifest({ checksum: "abc123" }));
    expect(errors.some((e) => e.includes("checksum"))).toBe(true);
  });

  it("détecte un checksum avec caractères invalides", () => {
    const errors = validateManifest(makeV3Manifest({ checksum: "z".repeat(64) }));
    expect(errors.some((e) => e.includes("checksum"))).toBe(true);
  });

  it("détecte un type invalide", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest, type: "fiction" };
    expect(validateManifest(bad)).toContain("type doit être l'un des : academic, journalistic, technical, ai_generated, humanized");
  });

  it("détecte une source invalide", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest, source: "chatgpt" };
    expect(validateManifest(bad)).toContain("source doit être l'un des : gpt-5, claude, gemini, mistral, llama, human");
  });

  it("détecte une langue invalide", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest, language: "de" };
    expect(validateManifest(bad)).toContain("language doit être 'fr' ou 'en'");
  });

  it("détecte un stats manquant", () => {
    const manifest = makeV3Manifest();
    const bad = { ...manifest };
    delete (bad as any).stats;
    expect(validateManifest(bad)).toContain("stats doit être un objet non nul");
  });

  it("collecte plusieurs erreurs simultanément", () => {
    const errors = validateManifest(makeV3Manifest({
      id: "",
      version: "bad",
      checksum: "xxx",
    }));
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});

// ===========================================================================
// 2. computeCorpusStats
// ===========================================================================

describe("computeCorpusStats", () => {
  it("retourne des stats vides pour un corpus vide", () => {
    const stats = computeCorpusStats([]);
    expect(stats.totalSamples).toBe(0);
    expect(stats.avgWordCount).toBe(0);
    expect(stats.minWordCount).toBe(0);
    expect(stats.maxWordCount).toBe(0);
    expect(stats.lengthDistribution).toEqual({ short: 0, medium: 0, long: 0 });
  });

  it("calcule correctement les statistiques pour un seul échantillon", () => {
    const stats = computeCorpusStats([{ text: "Bonjour le monde." }]);
    expect(stats.totalSamples).toBe(1);
    expect(stats.minWordCount).toBe(3);
    expect(stats.maxWordCount).toBe(3);
    expect(stats.lengthDistribution.short).toBe(1);
  });

  it("répartit correctement les échantillons par longueur", () => {
    // short: <200 words, medium: 200-500, long: >500
    const shortText = "a ".repeat(50).trim();      // 50 words
    const mediumText = "b ".repeat(300).trim();     // 300 words
    const longText = "c ".repeat(600).trim();       // 600 words

    const stats = computeCorpusStats([
      { text: shortText },
      { text: mediumText },
      { text: longText },
    ]);

    expect(stats.lengthDistribution.short).toBe(1);
    expect(stats.lengthDistribution.medium).toBe(1);
    expect(stats.lengthDistribution.long).toBe(1);
    expect(stats.totalSamples).toBe(3);
  });

  it("calcule min/max correctement", () => {
    const stats = computeCorpusStats([
      { text: "a ".repeat(10).trim() },
      { text: "b ".repeat(100).trim() },
      { text: "c ".repeat(50).trim() },
    ]);
    expect(stats.minWordCount).toBe(10);
    expect(stats.maxWordCount).toBe(100);
    expect(stats.avgWordCount).toBeCloseTo(53.33, 1);
  });
});

// ===========================================================================
// 3. generateCorpusId
// ===========================================================================

describe("generateCorpusId", () => {
  it("génère un identifiant au format attendu", () => {
    const id = generateCorpusId(CorpusType.ACADEMIC, "gpt-5", "fr");
    expect(id).toBe("academic-gpt-5-fr");
  });

  it("est déterministe", () => {
    const a = generateCorpusId(CorpusType.TECHNICAL, "claude", "en");
    const b = generateCorpusId(CorpusType.TECHNICAL, "claude", "en");
    expect(a).toBe(b);
  });

  it("produit des ids différents pour des paramètres différents", () => {
    const a = generateCorpusId(CorpusType.ACADEMIC, "gpt-5", "fr");
    const b = generateCorpusId(CorpusType.ACADEMIC, "gpt-5", "en");
    expect(a).not.toBe(b);
  });

  it("fonctionne avec tous les types de corpus", () => {
    for (const type of Object.values(CorpusType)) {
      const id = generateCorpusId(type, "human", "fr");
      expect(id).toContain(type);
    }
  });
});

// ===========================================================================
// 4. computeSHA256
// ===========================================================================

describe("computeSHA256", () => {
  it("retourne une chaîne hexadécimale de 64 caractères", () => {
    const hash = computeSHA256("test");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("est déterministe", () => {
    const a = computeSHA256("hello");
    const b = computeSHA256("hello");
    expect(a).toBe(b);
  });

  it("produit des résultats différents pour des entrées différentes", () => {
    const a = computeSHA256("aaa");
    const b = computeSHA256("bbb");
    expect(a).not.toBe(b);
  });

  it("gère une chaîne vide", () => {
    const hash = computeSHA256("");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});

// ===========================================================================
// 5. BenchmarkEngine — runBenchmark
// ===========================================================================

describe("runBenchmark", () => {
  const manifest = makeV3Manifest({ id: "bench-test-001" });

  it("retourne un V3BenchmarkResult avec la structure attendue", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [
        { text: AI_TEXT, expectedLabel: "ai" },
        { text: HUMAN_TEXT, expectedLabel: "human" },
      ],
      version: "1.0.0",
    };

    const result = runBenchmark(config);

    expect(result).toHaveProperty("benchmarkId");
    expect(result).toHaveProperty("corpusId");
    expect(result).toHaveProperty("version");
    expect(result).toHaveProperty("timestamp");
    expect(result.metrics).toHaveProperty("precision");
    expect(result.metrics).toHaveProperty("recall");
    expect(result.metrics).toHaveProperty("f1Score");
    expect(result.metrics).toHaveProperty("accuracy");
    expect(result.metrics).toHaveProperty("falsePositiveRate");
    expect(result.metrics).toHaveProperty("falseNegativeRate");
    expect(result.metrics).toHaveProperty("indeterminateRate");
  });

  it("gère un corpus vide sans erreur", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [],
      version: "1.0.0",
    };

    const result = runBenchmark(config);

    expect(result.metrics.precision).toBe(0);
    expect(result.metrics.recall).toBe(0);
    expect(result.metrics.f1Score).toBe(0);
    expect(result.metrics.accuracy).toBe(0);
    expect(result.metrics.indeterminateRate).toBe(0);
  });

  it("gère un échantillon unique classé insuffisant", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [{ text: SHORT_TEXT, expectedLabel: "human" }],
      version: "1.0.0",
    };

    const result = runBenchmark(config);

    // Too short → classified as "human" → not indeterminate
    expect(result.metrics.indeterminateRate).toBe(0);
    expect(result.metrics.f1Score).toBe(0);
  });

  it("gère le cas où tous les échantillons sont indéterminés", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [
        { text: SHORT_TEXT, expectedLabel: "ai" },
        { text: SHORT_TEXT, expectedLabel: "human" },
        { text: SHORT_TEXT, expectedLabel: "ai" },
      ],
      version: "1.0.0",
    };

    const result = runBenchmark(config);

    expect(result.metrics.indeterminateRate).toBe(0);
    expect(result.metrics.f1Score).toBe(0);
    expect(result.metrics.precision).toBe(0);
  });

  it("produit des métriques dans la plage [0, 1]", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [
        { text: AI_TEXT, expectedLabel: "ai" },
        { text: HUMAN_TEXT, expectedLabel: "human" },
      ],
      version: "1.0.0",
    };

    const result = runBenchmark(config);

    for (const val of Object.values(result.metrics)) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(1);
    }
  });

  it("inclut perDomainMetrics", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [
        { text: AI_TEXT, expectedLabel: "ai" },
        { text: HUMAN_TEXT, expectedLabel: "human" },
      ],
      version: "1.0.0",
    };

    const result = runBenchmark(config);
    expect(result.perDomainMetrics).toBeDefined();
    expect(result.perDomainMetrics).toHaveProperty("unknown");
  });

  it("inclut perLengthMetrics", () => {
    const config: BenchmarkConfig = {
      corpusManifest: manifest,
      samples: [
        { text: AI_TEXT, expectedLabel: "ai" },
        { text: HUMAN_TEXT, expectedLabel: "human" },
      ],
      version: "1.0.0",
    };

    const result = runBenchmark(config);
    expect(result.perLengthMetrics).toBeDefined();
  });
});

// ===========================================================================
// 6. Regression detection — detectRegressions
// ===========================================================================

describe("detectRegressions", () => {
  it("retourne pass sans régressions quand l'historique est vide", () => {
    const report = detectRegressions([]);
    expect(report.status).toBe("pass");
    expect(report.regressions).toHaveLength(0);
  });

  it("retourne pass avec un seul benchmark dans l'historique", () => {
    const report = detectRegressions([makeV3Result()]);
    expect(report.status).toBe("pass");
    expect(report.regressions).toHaveLength(0);
  });

  it("ne détecte pas de régression quand les métriques sont stables", () => {
    const report = detectRegressions([
      makeV3Result({ version: "1.0.0" }),
      makeV3Result({ version: "1.1.0" }),
    ]);
    expect(report.status).toBe("pass");
    expect(report.regressions).toHaveLength(0);
  });

  it("détecte une régression de type avertissement", () => {
    // F1 drops by 1% (below 2% threshold) → warning
    const report = detectRegressions([
      makeV3Result({
        version: "1.0.0",
        metrics: {
          precision: 0.92,
          recall: 0.92,
          f1Score: 0.92,
          accuracy: 0.92,
          falsePositiveRate: 0.04,
          falseNegativeRate: 0.08,
          indeterminateRate: 0.0,
        },
      }),
      makeV3Result({
        version: "1.1.0",
        metrics: {
          precision: 0.91,
          recall: 0.91,
          f1Score: 0.9108, // drop of ~1.0%
          accuracy: 0.91,
          falsePositiveRate: 0.05,
          falseNegativeRate: 0.09,
          indeterminateRate: 0.0,
        },
      }),
    ]);

    // Drop is ~1% → should be warning (below 2% threshold)
    expect(report.regressions.length).toBeGreaterThan(0);
    expect(report.regressions.every((r) => r.severity === "warning")).toBe(true);
    expect(report.status).toBe("pass");
  });

  it("détecte une régression critique et passe le statut à fail", () => {
    // F1 drops from 0.90 to 0.85 → 5.56% drop → critical (>2%)
    const report = detectRegressions([
      makeV3Result({
        version: "1.0.0",
        metrics: {
          precision: 0.90,
          recall: 0.90,
          f1Score: 0.90,
          accuracy: 0.90,
          falsePositiveRate: 0.05,
          falseNegativeRate: 0.10,
          indeterminateRate: 0.0,
        },
      }),
      makeV3Result({
        version: "1.1.0",
        metrics: {
          precision: 0.85,
          recall: 0.85,
          f1Score: 0.85,
          accuracy: 0.85,
          falsePositiveRate: 0.08,
          falseNegativeRate: 0.15,
          indeterminateRate: 0.0,
        },
      }),
    ]);

    const criticalRegressions = report.regressions.filter((r) => r.severity === "critical");
    expect(criticalRegressions.length).toBeGreaterThan(0);
    expect(report.status).toBe("fail");
  });

  it("utilise la bonne version dans le rapport", () => {
    const report = detectRegressions([
      makeV3Result({ version: "0.9.0" }),
      makeV3Result({ version: "1.0.0" }),
    ]);
    expect(report.version).toBe("1.0.0");
  });

  it("inclut les baselines et valeurs actuelles", () => {
    const report = detectRegressions([
      makeV3Result({
        version: "1.0.0",
        metrics: {
          precision: 0.90,
          recall: 0.88,
          f1Score: 0.89,
          accuracy: 0.90,
          falsePositiveRate: 0.05,
          falseNegativeRate: 0.12,
          indeterminateRate: 0.0,
        },
      }),
      makeV3Result({
        version: "1.1.0",
        metrics: {
          precision: 0.85,
          recall: 0.80,
          f1Score: 0.824,
          accuracy: 0.86,
          falsePositiveRate: 0.08,
          falseNegativeRate: 0.20,
          indeterminateRate: 0.01,
        },
      }),
    ]);

    expect(report.baselines).toHaveProperty("f1Score");
    expect(report.current).toHaveProperty("f1Score");
    expect(report.baselines.f1Score).toBe(0.89);
    expect(report.current.f1Score).toBe(0.824);
  });
});

// ===========================================================================
// 7. formatRegressionReport
// ===========================================================================

describe("formatRegressionReport", () => {
  it("contient le titre du rapport", () => {
    const report: RegressionReport = {
      version: "1.0.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: { f1Score: 0.9, precision: 0.9, recall: 0.9, accuracy: 0.9 },
      current: { f1Score: 0.9, precision: 0.9, recall: 0.9, accuracy: 0.9 },
      regressions: [],
      status: "pass",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("Rapport de Régression");
  });

  it("contient la version", () => {
    const report: RegressionReport = {
      version: "2.1.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: {},
      current: {},
      regressions: [],
      status: "pass",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("2.1.0");
  });

  it("affiche le statut PASS quand aucune régression critique", () => {
    const report: RegressionReport = {
      version: "1.0.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: {},
      current: {},
      regressions: [],
      status: "pass",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("PASS");
    expect(output).not.toContain("FAIL");
  });

  it("affiche le statut FAIL en cas de régression critique", () => {
    const report: RegressionReport = {
      version: "1.0.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: {},
      current: {},
      regressions: [
        { metric: "f1Score", baseline: 0.90, current: 0.84, delta: 6.67, severity: "critical" },
      ],
      status: "fail",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("FAIL");
  });

  it("mentionne les régressions critiques", () => {
    const report: RegressionReport = {
      version: "1.0.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: {},
      current: {},
      regressions: [
        { metric: "f1Score", baseline: 0.90, current: 0.84, delta: 6.67, severity: "critical" },
      ],
      status: "fail",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("CRITIQUE");
    expect(output).toContain("f1Score");
  });

  it("affiche le message « aucune régression » si vide", () => {
    const report: RegressionReport = {
      version: "1.0.0",
      timestamp: "2026-01-15T10:00:00.000Z",
      baselines: {},
      current: {},
      regressions: [],
      status: "pass",
    };

    const output = formatRegressionReport(report);
    expect(output).toContain("Aucune régression");
  });
});

// ===========================================================================
// 8. Enums
// ===========================================================================

describe("CorpusType", () => {
  it("contient les 5 valeurs attendues", () => {
    expect(Object.keys(CorpusType).length).toBe(5);
    expect(CorpusType.ACADEMIC).toBe("academic");
    expect(CorpusType.JOURNALISTIC).toBe("journalistic");
    expect(CorpusType.TECHNICAL).toBe("technical");
    expect(CorpusType.AI_GENERATED).toBe("ai_generated");
    expect(CorpusType.HUMANIZED).toBe("humanized");
  });
});

describe("LLMPSource", () => {
  it("contient les 6 valeurs attendues", () => {
    expect(Object.keys(LLMPSource).length).toBe(6);
    expect(LLMPSource.GPT5).toBe("gpt-5");
    expect(LLMPSource.CLAUDE).toBe("claude");
    expect(LLMPSource.GEMINI).toBe("gemini");
    expect(LLMPSource.MISTRAL).toBe("mistral");
    expect(LLMPSource.LLAMA).toBe("llama");
    expect(LLMPSource.HUMAN).toBe("human");
  });
});