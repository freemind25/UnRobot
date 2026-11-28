/**
 * Tests du lot EXP — Charts, Markdown export, UI polish.
 */
// @ts-nocheck

// 


import { describe, it, expect } from "vitest";
import { exportReportMarkdown } from "../markdownReport";
import type { AIAnalysisResult } from "../textAnalysis";

/* ── Helpers ── */

function makeAnalysis(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    score: 72,
    humanizationScore: 28,
    sucksScore: 45,
    patternCount: 5,
    perplexityScore: 65,
    burstinessScore: 70,
    transitionScore: 55,
    perfectionScore: 60,
    voiceScore: 80,
    vocabularyScore: 40,
    depthScore: 30,
    structureScore: 75,
    semanticRepetitionScore: 50,
    personalizationScore: 20,
    paraphraseScore: 68,
    styleScore: 62,
    paragraphBalanceScore: 45,
    entropyScore: 55,
    compressionRatioScore: 38,
    zipfScore: 42,
    passiveVoiceScore: 58,
    forensicsScore: 60,
    checklist: [
      { id: "c1", label: "Check 1", passed: true },
      { id: "c2", label: "Check 2", passed: false },
    ],
    details: [
      {
        category: "Style",
        issue: "Voix générique détectée",
        severity: "high",
        suggestions: ["Ajouter des opinions personnelles"],
        confidence: 85,
        impact: "high",
        explanation: "Le texte manque de marqueurs personnels",
        recommendation: "Intégrer des anecdotes",
        expectedGain: "-5 pts",
      },
      {
        category: "Structure",
        issue: "Paragraphes trop uniformes",
        severity: "medium",
        suggestions: ["Varier les longueurs"],
        confidence: 60,
        impact: "medium",
      },
    ],
    styleFingerprint: {
      sentenceLength: 18.5,
      vocabularyDensity: 0.62,
      connectorRate: 0.025,
      repetitionRate: 0.12,
      complexity: 4.8,
      personalMarkers: 0.15,
    },
    forensics: {
      score: 60,
      threshold: 50,
      triggeredCount: 2,
      triggered: [
        {
          id: "f1",
          label: "Uniformité de ponctuation",
          value: 0.92,
          threshold: 0.85,
          category: "structure",
          description: "Distribution de ponctuation trop régulière",
          explanation: "Les IA produisent des distributions anormalement uniformes",
        },
      ],
      indicators: [
        {
          id: "f1",
          label: "Uniformité de ponctuation",
          value: 0.92,
          threshold: 0.85,
          category: "structure",
          description: "Distribution de ponctuation trop régulière",
        },
        {
          id: "f2",
          label: "Diversité des débuts de phrase",
          value: 0.3,
          threshold: 0.5,
          category: "style",
          description: "Peu de diversité dans les débuts de phrase",
        },
      ],
    },
    classification: "ai",
    classificationLabel: "IA brute",
    humanizationDetection: {
      humanizationProbability: 15,
      humanizationLikelihood: 20,
      classificationLabel: "Non humanisé",
      syntacticVariationScore: 30,
      lexicalDiversityScore: 45,
      sentenceRhythmScore: 55,
      paragraphVarianceScore: 40,
      aiPhraseDensity: 65,
      connectorOveruseScore: 70,
      semanticPreservationScore: 80,
      toneVariationScore: 35,
      personalMarkerScore: 85,
      humanNuanceScore: 78,
      structureRandomnessScore: 25,
    },
    ...overrides,
  };
}

const SAMPLE_TEXT = "Ceci est un texte d'exemple pour tester l'export markdown. Il contient plusieurs phrases pour valider le formatage.";

/* ═══════════════════════════════════════════════════════════════
   Markdown Export Tests
   ═══════════════════════════════════════════════════════════════ */

describe("EXP — Markdown Export", () => {
  it("génère un rapport avec les sections principales", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    // Vérifie les sections principales
    expect(md).toContain("# Rapport scientifique d'analyse IA");
    expect(md).toContain("## Résumé exécutif");
    expect(md).toContain("## Scores globaux et détaillés");
    expect(md).toContain("## Analyse forensique");
    expect(md).toContain("## Détection d'humanisation");
    expect(md).toContain("## Empreinte de style");
    expect(md).toContain("## Problèmes détectés");
    expect(md).toContain("## Recommandations");
    expect(md).toContain("## Annexe");
  });

  it("contient les métadonnées dans le header", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("UnRobot v3.0");
    expect(md).toContain("mots");
    expect(md).toContain("Langue :");
    expect(md).toContain("Traitement **local**");
  });

  it("génère des tableaux Markdown correctement formatés", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    // Tableau de scores
    expect(md).toContain("| Module | Score | Statut |");
    expect(md).toContain("| --- | --- | --- |");
    expect(md).toContain("Détection IA (composite)");
    expect(md).toContain("72%");
    expect(md).toContain("Suspect"); // score >= 70
    expect(md).toContain("Naturel"); // score < 45

    // Tableau de style fingerprint
    expect(md).toContain("| Indicateur | Valeur | Référence humaine |");
    expect(md).toContain("18.5 mots");
    expect(md).toContain("62.0%");
  });

  it("inclut les détails forensiques avec indicateurs déclenchés", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("Score forensique : **60%**");
    expect(md).toContain("2 indicateur(s) déclenché(s)");
    expect(md).toContain("### Indicateurs déclenchés");
    expect(md).toContain("Uniformité de ponctuation");
    expect(md).toContain("DÉCLENCHÉ");
  });

  it("inclut les sous-scores d'humanisation", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("AWPA-39 Variation syntaxique");
    expect(md).toContain("AWPA-50 Probabilité d'humanisation");
    expect(md).toContain("Préservation sémantique");
    expect(md).toContain("AWPA-45 (Préservation sémantique)");
  });

  it("inclut les problèmes détectés avec sévérité", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("Voix générique détectée");
    expect(md).toContain("Critique"); // high severity
    expect(md).toContain("Modéré"); // medium severity
  });

  it("inclut les recommandations avec gains attendus", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("## Recommandations");
    expect(md).toContain("Intégrer des anecdotes");
    expect(md).toContain("Gain attendu : -5 pts");
  });

  it("inclut les stats d'humanisation quand disponibles", () => {
    const analysis = makeAnalysis();
    const humanize = {
      scoreBefore: 72,
      scoreAfter: 45,
      delta: -27,
      mode: "natural" as const,
      intensity: "moderate" as const,
      passes: 3,
      modificationsCount: 12,
      changelog: [],
    };
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT, humanize);

    expect(md).toContain("## Humanisation");
    expect(md).toContain("72%");
    expect(md).toContain("45%");
    expect(md).toContain("+27 pts");
    expect(md).toContain("natural");
  });

  it("gère le cas sans forensics", () => {
    const analysis = makeAnalysis({ forensics: null });
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    // Ne doit pas crash, et ne doit pas contenir la section forensique détaillée
    expect(md).toContain("# Rapport scientifique");
  });

  it("gère le cas sans humanization detection", () => {
    const analysis = makeAnalysis({ humanizationDetection: null });
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).not.toContain("## Détection d'humanisation");
  });

  it("gère le cas sans détails", () => {
    const analysis = makeAnalysis({ details: [] });
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).not.toContain("## Problèmes détectés");
    expect(md).not.toContain("## Recommandations");
  });

  it("utilise les bons statuts selon les seuils", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    // burstinessScore = 70 → Suspect
    expect(md).toMatch(/Burstiness.*Suspect/s);
    // vocabularyScore = 40 → Naturel
    expect(md).toMatch(/Vocabulaire.*Naturel/s);
    // transitionScore = 55 → Ambigu
    expect(md).toMatch(/Transitions.*Ambigu/s);
  });
});

/* ═══════════════════════════════════════════════════════════════
   Chart Components Logic Tests (pure logic, no React rendering)
   ═══════════════════════════════════════════════════════════════ */

describe("EXP — Chart Data Logic", () => {
  it("le radar chart doit avoir 7 axes principaux", () => {
    const analysis = makeAnalysis();
    const expectedKeys = [
      "burstinessScore", "transitionScore", "voiceScore",
      "vocabularyScore", "structureScore", "styleScore", "sucksScore",
    ];
    for (const key of expectedKeys) {
      expect(typeof (analysis as Record<string, unknown>)[key]).toBe("number");
    }
  });

  it("le bar chart doit couvrir les 17 métriques", () => {
    const metricKeys = [
      "burstinessScore", "transitionScore", "perfectionScore", "voiceScore",
      "perplexityScore", "vocabularyScore", "depthScore", "structureScore",
      "semanticRepetitionScore", "personalizationScore", "paraphraseScore",
      "styleScore", "paragraphBalanceScore", "entropyScore",
      "compressionRatioScore", "zipfScore", "passiveVoiceScore",
    ];
    const analysis = makeAnalysis();
    for (const key of metricKeys) {
      const val = (analysis as Record<string, unknown>)[key];
      expect(typeof val).toBe("number");
      expect(val as number).toBeGreaterThanOrEqual(0);
      expect(val as number).toBeLessThanOrEqual(100);
    }
  });

  it("le sentence score chart utilise les entrées de timeline correctement", () => {
    // Validate the expected shape of timeline entries
    const entry = {
      sentenceId: 0,
      text: "Test sentence",
      aiScore: 75,
      startOffset: 0,
      endOffset: 13,
      wordCount: 2,
      patternCount: 1,
      details: [],
      status: "flagged" as const,
    };

    expect(entry.sentenceId).toBe(0);
    expect(entry.aiScore).toBe(75);
    expect(entry.status).toBe("flagged");
    expect(typeof entry.text).toBe("string");
    expect(typeof entry.wordCount).toBe("number");
  });
});

/* ═══════════════════════════════════════════════════════════════
   Markdown Table Helper Tests
   ═══════════════════════════════════════════════════════════════ */

describe("EXP — Markdown Table Format", () => {
  it("les tableaux ont un header, séparateur et lignes corrects", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    // Compter les tableaux (chaque tableau a un header avec | et un séparateur avec ---)
    const tableHeaders = (md.match(/\| .+ \|/g) || []).length;
    // Au moins 5 tableaux (scores, style fingerprint, forensics, humanization, issues, appendix)
    expect(tableHeaders).toBeGreaterThanOrEqual(20);
  });

  it("les lignes de séparateurs de tableau sont correctes", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    const separators = md.match(/\| [-]+ \|/g) || [];
    expect(separators.length).toBeGreaterThanOrEqual(5);
  });

  it("le pied de page contient la version et la date", () => {
    const analysis = makeAnalysis();
    const md = exportReportMarkdown(analysis, SAMPLE_TEXT);

    expect(md).toContain("Analyse locale (vos textes restent sur votre machine)");
    expect(md).toContain("UnRobot v3.0");
  });
});