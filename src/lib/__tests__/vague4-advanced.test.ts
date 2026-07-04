/**
 * Vague 4 Advanced Tests — V4 AdvancedFingerprint + Domain Templates + Style Transfer Engine
 *
 * 40+ tests covering the three new V4 modules.
 * Does NOT modify any existing test files.
 */
import { describe, it, expect } from "vitest";
import {
  computeAdvancedFingerprint,
  compareFingerprints,
  fingerprintStability,
  type AdvancedFingerprint as V4AdvancedFingerprint,
} from "../v4Fingerprint";
import {
  DOMAIN_TEMPLATES,
  getDomainTemplate,
  applyDomainTemplate,
  detectDomain,
  type DomainType,
} from "../knowledge/domainTemplates";
import {
  analyzeStyleProfile,
  createTransferPlan,
  estimateTransferFeasibility,
  type StyleProfile,
  type TransferPlan,
} from "../styleTransferEngine";
import type { AIAnalysisResult } from "../textAnalysis";

// ── Sample texts ───────────────────────────────────────────────────────────

const FRENCH_TEXT = `J'ai pas mal réfléchi à la question. Finalement, je pense que c'est une bonne idée — mais pas sans réserves. La première chose qui me frappe, c'est l'évidence du résultat. Simple, direct. Pourquoi faire compliqué quand on peut faire simple ? Bref, je suis convaincu. Et toi, tu en penses quoi ? Cette approche permet de résoudre le problème de manière efficace, bien que certains détails méritent attention. Les résultats obtenus semblent significatifs. Cependant, il est essentiel de considérer les implications.`;

const ENGLISH_TEXT = `I've been thinking about this question for a while. Finally, I think it's a good idea — but not without reservations. The first thing that strikes me is the obviousness of the result. Simple, direct. Why make things complicated when they can be simple? In short, I'm convinced. And you, what do you think? This approach seems to solve the problem effectively, although some details deserve attention. The results obtained appear significant. However, it is essential to consider the implications.`;

const SHORT_TEXT = "Bonjour le monde.";

const LONG_TEXT = FRENCH_TEXT.repeat(5);

const AI_LIKE_TEXT = `Il est important de noter que cette approche permet de résoudre le problème de manière efficace. En outre, il convient de souligner que les résultats obtenus sont très significatifs. Par conséquent, il est essentiel de considérer les implications de cette découverte pour l'avenir de la recherche. De plus, il convient de mentionner que cette méthode a été validée par plusieurs études indépendantes. En effet, les données recueillies confirment les hypothèses initiales de manière convaincante. Il est également important de noter que cette analyse a été réalisée dans des conditions rigoureuses.`;

const ACADEMIC_TEXT = `Les résultats de cette étude (Dupont, 2023) montrent une corrélation significative entre les deux variables (r = 0.85, p < 0.01). Il semble que cette relation soit médiatisée par un troisième facteur. L'analyse de régression (Tableau 2) confirme cette hypothèse. Les résultats obtenus par Martin et al. (2022) suggèrent également une telle relation. Il est possible que des biais méthodologiques expliquent en partie ces différences. Les figures 3 et 4 illustrent l'évolution des mesures au cours de l'expérience.`;

const TECHNICAL_TEXT = `Pour installer le module, exécutez "npm install @unrobot/core@2.1.0". La configuration par défaut utilise le port 3000. La version 1.5.3 du navigateur est requise au minimum. Le délai d'attente est de 500ms. L'API retourne un objet JSON avec les champs id, name et status. Le CPU doit supporter les instructions AVX2. La mémoire requise est de 2 GB minimum.`;

const LEGAL_TEXT = `Article 12 - Aux termes du présent contrat, le prestataire s'engage à fournir les services décrits à l'Annexe A, conformément aux spécifications définies à l'Article 3. En vertu de la clause 5.2, toute modification du cahier des charges devra faire l'objet d'un avenant signé par les deux parties. La « Société Prestataire » désigne l'entité légale identifiée à l'Article 1. Sous réserve des dispositions de l'Article 8, le présent contrat est soumis au droit français.`;

// ── Tests: Advanced Fingerprint (15 tests) ──────────────────────────────────

describe("V4 computeAdvancedFingerprint", () => {
  it("returns all 5 categories populated", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp).toHaveProperty("basic");
    expect(fp).toHaveProperty("syntax");
    expect(fp).toHaveProperty("rhythm");
    expect(fp).toHaveProperty("lexical");
    expect(fp).toHaveProperty("stylistic");
  });

  it("basic category has all 6 fields", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.basic).toHaveProperty("avgSentenceLength");
    expect(fp.basic).toHaveProperty("vocabularyDensity");
    expect(fp.basic).toHaveProperty("connectorRate");
    expect(fp.basic).toHaveProperty("repetitionRate");
    expect(fp.basic).toHaveProperty("complexity");
    expect(fp.basic).toHaveProperty("personalMarkers");
  });

  it("syntax category has all 6 fields", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.syntax).toHaveProperty("subjectFirstRate");
    expect(fp.syntax).toHaveProperty("adverbFirstRate");
    expect(fp.syntax).toHaveProperty("prepositionalStartRate");
    expect(fp.syntax).toHaveProperty("subordinateRate");
    expect(fp.syntax).toHaveProperty("interrogativeRate");
    expect(fp.syntax).toHaveProperty("imperativeRate");
  });

  it("rhythm category has all 5 fields", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.rhythm).toHaveProperty("sentenceLengthCV");
    expect(fp.rhythm).toHaveProperty("punctuationPer100Words");
    expect(fp.rhythm).toHaveProperty("avgClauseCount");
    expect(fp.rhythm).toHaveProperty("shortSentenceRate");
    expect(fp.rhythm).toHaveProperty("longSentenceRate");
  });

  it("lexical category has all 5 fields", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.lexical).toHaveProperty("hapaxLegomenaRate");
    expect(fp.lexical).toHaveProperty("functionalWordRate");
    expect(fp.lexical).toHaveProperty("abstractWordRate");
    expect(fp.lexical).toHaveProperty("avgWordLength");
    expect(fp.lexical).toHaveProperty("typeTokenRatio");
  });

  it("stylistic category has all 5 fields", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.stylistic).toHaveProperty("firstPersonRate");
    expect(fp.stylistic).toHaveProperty("passiveRate");
    expect(fp.stylistic).toHaveProperty("nominalizationRate");
    expect(fp.stylistic).toHaveProperty("hedgingRate");
    expect(fp.stylistic).toHaveProperty("exclamationRate");
  });

  it("works with French text and produces valid values", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    expect(fp.basic.avgSentenceLength).toBeGreaterThan(0);
    expect(fp.basic.vocabularyDensity).toBeGreaterThanOrEqual(0);
    expect(fp.basic.vocabularyDensity).toBeLessThanOrEqual(1);
    expect(fp.lexical.hapaxLegomenaRate).toBeGreaterThanOrEqual(0);
    expect(fp.lexical.hapaxLegomenaRate).toBeLessThanOrEqual(1);
  });

  it("works with English text and produces valid values", () => {
    const fp = computeAdvancedFingerprint(ENGLISH_TEXT);
    expect(fp.basic.avgSentenceLength).toBeGreaterThan(0);
    expect(fp.basic.vocabularyDensity).toBeGreaterThanOrEqual(0);
    expect(fp.basic.vocabularyDensity).toBeLessThanOrEqual(1);
  });

  it("handles short text without crashing", () => {
    const fp = computeAdvancedFingerprint(SHORT_TEXT);
    expect(fp).toBeDefined();
    expect(fp.basic.avgSentenceLength).toBeGreaterThanOrEqual(0);
  });

  it("handles empty text without crashing", () => {
    const fp = computeAdvancedFingerprint("");
    expect(fp).toBeDefined();
    expect(fp.basic.avgSentenceLength).toBe(0);
  });

  it("handles single word text", () => {
    const fp = computeAdvancedFingerprint("Bonjour");
    expect(fp).toBeDefined();
    expect(fp.basic.avgSentenceLength).toBeGreaterThanOrEqual(0);
  });

  it("produces non-negative values for all metrics", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    const checkNonNeg = (obj: Record<string, unknown>) => {
      for (const v of Object.values(obj)) {
        if (typeof v === "number") {
          expect(v).toBeGreaterThanOrEqual(0);
        } else if (typeof v === "object" && v !== null) {
          checkNonNeg(v as Record<string, unknown>);
        }
      }
    };
    checkNonNeg(fp as unknown as Record<string, unknown>);
  });

  it("longer text produces higher stability score", () => {
    const shortFp = computeAdvancedFingerprint(SHORT_TEXT);
    const longFp = computeAdvancedFingerprint(LONG_TEXT);
    const shortWords = SHORT_TEXT.split(/\s+/).length;
    const longWords = LONG_TEXT.split(/\s+/).length;
    const shortStability = fingerprintStability(shortFp, shortWords);
    const longStability = fingerprintStability(longFp, longWords);
    expect(longStability).toBeGreaterThan(shortStability);
  });

  it("stability score returns 0 for very few words", () => {
    const fp = computeAdvancedFingerprint("");
    expect(fingerprintStability(fp, 0)).toBe(0);
    expect(fingerprintStability(fp, 5)).toBe(0);
  });

  it("stability score is in 0-100 range", () => {
    const fp = computeAdvancedFingerprint(LONG_TEXT);
    const words = LONG_TEXT.split(/\s+/).length;
    const stability = fingerprintStability(fp, words);
    expect(stability).toBeGreaterThanOrEqual(0);
    expect(stability).toBeLessThanOrEqual(100);
  });
});

// ── Tests: Fingerprint Comparison (8 tests) ─────────────────────────────────

describe("V4 compareFingerprints", () => {
  it("identical fingerprints produce high similarity", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    const result = compareFingerprints(fp, fp);
    expect(result.similarity).toBeGreaterThan(95);
    expect(result.verdict).toBe("same_author");
  });

  it("very different texts produce lower similarity than identical texts", () => {
    const fpSame = computeAdvancedFingerprint(FRENCH_TEXT);
    const sameResult = compareFingerprints(fpSame, fpSame);
    const fp1 = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const fp2 = computeAdvancedFingerprint(FRENCH_TEXT);
    const diffResult = compareFingerprints(fp1, fp2);
    expect(diffResult.similarity).toBeLessThan(sameResult.similarity);
  });

  it("comparison is deterministic", () => {
    const fp1 = computeAdvancedFingerprint(FRENCH_TEXT);
    const fp2 = computeAdvancedFingerprint(ENGLISH_TEXT);
    const r1 = compareFingerprints(fp1, fp2);
    const r2 = compareFingerprints(fp1, fp2);
    expect(r1.similarity).toBe(r2.similarity);
    expect(r1.verdict).toBe(r2.verdict);
    expect(r1.confidence).toBe(r2.confidence);
    expect(r1.differences.length).toBe(r2.differences.length);
  });

  it("returns verdict same_author for similarity > 85", () => {
    const fp = computeAdvancedFingerprint(FRENCH_TEXT);
    const result = compareFingerprints(fp, fp);
    expect(result.verdict).toBe("same_author");
  });

  it("identical text similarity is greater than cross-text similarity", () => {
    const fpA = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const fpB = computeAdvancedFingerprint(FRENCH_TEXT);
    const crossResult = compareFingerprints(fpA, fpB);
    const selfResult = compareFingerprints(fpA, fpA);
    // Cross-text similarity should be strictly less than self-similarity
    expect(selfResult.similarity).toBeGreaterThan(crossResult.similarity);
  });

  it("differences array is populated for different texts", () => {
    const fp1 = computeAdvancedFingerprint(FRENCH_TEXT);
    const fp2 = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const result = compareFingerprints(fp1, fp2);
    expect(result.differences.length).toBeGreaterThan(0);
  });

  it("each difference has required fields", () => {
    const fp1 = computeAdvancedFingerprint(FRENCH_TEXT);
    const fp2 = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const result = compareFingerprints(fp1, fp2);
    for (const d of result.differences) {
      expect(d.feature).toBeTruthy();
      expect(typeof d.value1).toBe("number");
      expect(typeof d.value2).toBe("number");
      expect(typeof d.delta).toBe("number");
      expect(["low", "medium", "high"]).toContain(d.significance);
    }
  });

  it("confidence is in 0-100 range", () => {
    const fp1 = computeAdvancedFingerprint(FRENCH_TEXT);
    const fp2 = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const result = compareFingerprints(fp1, fp2);
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(100);
  });
});

// ── Tests: Domain Templates (10 tests) ──────────────────────────────────────

describe("V4 Domain Templates", () => {
  const DOMAIN_TYPES: DomainType[] = [
    "academic", "journalistic", "technical", "creative", "business", "legal",
  ];

  it("all 6 domain templates exist", () => {
    for (const domain of DOMAIN_TYPES) {
      expect(DOMAIN_TEMPLATES).toHaveProperty(domain);
    }
  });

  it("each template has required fields", () => {
    for (const domain of DOMAIN_TYPES) {
      const t = DOMAIN_TEMPLATES[domain];
      expect(t.id).toBe(domain);
      expect(typeof t.label).toBe("string");
      expect(t.label.length).toBeGreaterThan(0);
      expect(typeof t.description).toBe("string");
      expect(typeof t.thresholds).toBe("object");
      expect(typeof t.weightOverrides).toBe("object");
      expect(Array.isArray(t.additionalPatterns));
      expect(typeof t.styleProfile).toBe("object");
    }
  });

  it("each template has non-empty styleProfile ranges", () => {
    for (const domain of DOMAIN_TYPES) {
      const sp = DOMAIN_TEMPLATES[domain].styleProfile;
      expect(sp.expectedBurstiness[0]).toBeLessThanOrEqual(sp.expectedBurstiness[1]);
      expect(sp.expectedVocabulary[0]).toBeLessThanOrEqual(sp.expectedVocabulary[1]);
      expect(sp.expectedTransition[0]).toBeLessThanOrEqual(sp.expectedTransition[1]);
      expect(sp.expectedPerfection[0]).toBeLessThanOrEqual(sp.expectedPerfection[1]);
    }
  });

  it("each template has at least 2 additional patterns", () => {
    for (const domain of DOMAIN_TYPES) {
      const patterns = DOMAIN_TEMPLATES[domain].additionalPatterns;
      expect(patterns.length).toBeGreaterThanOrEqual(2);
      for (const p of patterns) {
        expect(p.id).toBeTruthy();
        expect(p.pattern).toBeTruthy();
        expect(["fr", "en", "both"]).toContain(p.language);
        expect(p.description).toBeTruthy();
      }
    }
  });

  it("getDomainTemplate returns correct template", () => {
    const academic = getDomainTemplate("academic");
    expect(academic.id).toBe("academic");
    expect(academic.label).toBe("Académique");
  });

  it("getDomainTemplate throws for unknown domain", () => {
    expect(() =>
      getDomainTemplate("nonexistent" as DomainType)
    ).toThrow();
  });

  it("applyDomainTemplate adjusts scores for academic domain", () => {
    const mockAnalysis: AIAnalysisResult = {
      score: 75,
      perplexityScore: 60,
      burstinessScore: 40,
      transitionScore: 65,
      perfectionScore: 55,
      voiceScore: 20,
      vocabularyScore: 60,
      depthScore: 50,
      structureScore: 45,
      semanticRepetitionScore: 30,
      personalizationScore: 25,
      paraphraseScore: 40,
      styleScore: 55,
      paragraphBalanceScore: 50,
      entropyScore: 55,
      compressionRatioScore: 45,
      zipfScore: 50,
      passiveVoiceScore: 30,
      humanizationScore: 40,
      sucksScore: 50,
      patternCount: 5,
      checklist: [],
      details: [],
      styleFingerprint: {
        sentenceLength: 18,
        vocabularyDensity: 0.6,
        connectorRate: 0.02,
        repetitionRate: 0.4,
        complexity: 4.5,
        personalMarkers: 0.1,
      },
      forensicsScore: 40,
      forensics: null,
      classification: "ai",
      classificationLabel: "IA probable",
      humanizationDetection: null,
    };

    const template = getDomainTemplate("academic");
    const adjusted = applyDomainTemplate(mockAnalysis, template);

    // Perfection threshold is 65; score is 55, so it should be reduced
    // (it's below the threshold, meaning it's less suspicious in academic)
    expect(adjusted.perfectionScore).toBeLessThanOrEqual(mockAnalysis.perfectionScore);
  });

  it("applyDomainTemplate does not increase scores above original", () => {
    const mockAnalysis: AIAnalysisResult = {
      score: 75,
      perplexityScore: 60,
      burstinessScore: 40,
      transitionScore: 65,
      perfectionScore: 55,
      voiceScore: 20,
      vocabularyScore: 60,
      depthScore: 50,
      structureScore: 45,
      semanticRepetitionScore: 30,
      personalizationScore: 25,
      paraphraseScore: 40,
      styleScore: 55,
      paragraphBalanceScore: 50,
      entropyScore: 55,
      compressionRatioScore: 45,
      zipfScore: 50,
      passiveVoiceScore: 30,
      humanizationScore: 40,
      sucksScore: 50,
      patternCount: 5,
      checklist: [],
      details: [],
      styleFingerprint: {
        sentenceLength: 18,
        vocabularyDensity: 0.6,
        connectorRate: 0.02,
        repetitionRate: 0.4,
        complexity: 4.5,
        personalMarkers: 0.1,
      },
      forensicsScore: 40,
      forensics: null,
      classification: "ai",
      classificationLabel: "IA probable",
      humanizationDetection: null,
    };

    const template = getDomainTemplate("academic");
    const adjusted = applyDomainTemplate(mockAnalysis, template);

    // Scores should never increase from adjustment
    expect(adjusted.perfectionScore).toBeLessThanOrEqual(mockAnalysis.perfectionScore);
    expect(adjusted.transitionScore).toBeLessThanOrEqual(mockAnalysis.transitionScore);
  });

  it("detectDomain identifies academic text", () => {
    const domain = detectDomain(ACADEMIC_TEXT);
    expect(domain).toBe("academic");
  });

  it("detectDomain identifies technical text", () => {
    const domain = detectDomain(TECHNICAL_TEXT);
    expect(domain).toBe("technical");
  });

  it("detectDomain returns null for generic ambiguous text", () => {
    const domain = detectDomain("Ceci est une phrase banale sans aucun marqueur spécifique.");
    expect(domain).toBeNull();
  });

  it("detectDomain identifies legal text", () => {
    const domain = detectDomain(LEGAL_TEXT);
    expect(domain).toBe("legal");
  });
});

// ── Tests: Style Transfer Engine (7 tests) ──────────────────────────────────

describe("V4 Style Transfer Engine", () => {
  it("analyzeStyleProfile returns valid profile", () => {
    const profile = analyzeStyleProfile(FRENCH_TEXT, "Test Profile");
    expect(profile).toBeDefined();
    expect(profile.name).toBe("Test Profile");
    expect(profile.sampleText).toBe(FRENCH_TEXT);
    expect(profile.wordCount).toBeGreaterThan(0);
    expect(profile.language).toMatch(/^(fr|en)$/);
    expect(profile.fingerprint).toBeDefined();
    expect(profile.fingerprint).toHaveProperty("basic");
    expect(profile.fingerprint).toHaveProperty("syntax");
    expect(profile.fingerprint).toHaveProperty("rhythm");
    expect(profile.fingerprint).toHaveProperty("lexical");
    expect(profile.fingerprint).toHaveProperty("stylistic");
  });

  it("analyzeStyleProfile generates unique IDs", () => {
    const p1 = analyzeStyleProfile(FRENCH_TEXT);
    const p2 = analyzeStyleProfile(ENGLISH_TEXT);
    // IDs should differ (extremely unlikely collision with timestamp + random)
    expect(p1.id).not.toBe(p2.id);
  });

  it("createTransferPlan identifies differences", () => {
    const source = analyzeStyleProfile(AI_LIKE_TEXT, "Source AI");
    const target = analyzeStyleProfile(FRENCH_TEXT, "Target Human");
    const plan = createTransferPlan(source, target);

    expect(plan).toBeDefined();
    expect(plan.differences.length).toBeGreaterThan(0);
    expect(plan.transformations.length).toBeGreaterThan(0);
  });

  it("createTransferPlan produces valid transformations", () => {
    const source = analyzeStyleProfile(AI_LIKE_TEXT, "Source AI");
    const target = analyzeStyleProfile(FRENCH_TEXT, "Target Human");
    const plan = createTransferPlan(source, target);

    for (const t of plan.transformations) {
      expect(["syntax", "rhythm", "lexical", "stylistic"]).toContain(t.category);
      expect(t.feature).toBeTruthy();
      expect(typeof t.currentValue).toBe("number");
      expect(typeof t.targetValue).toBe("number");
      expect(["easy", "medium", "hard"]).toContain(t.difficulty);
      expect(Array.isArray(t.techniques)).toBe(true);
      expect(t.techniques.length).toBeGreaterThan(0);
    }
  });

  it("createTransferPlan for identical texts has high feasibility", () => {
    const source = analyzeStyleProfile(FRENCH_TEXT, "Same");
    const target = analyzeStyleProfile(FRENCH_TEXT, "Same");
    const plan = createTransferPlan(source, target);
    expect(plan.overallFeasibility).toBeGreaterThan(80);
  });

  it("estimateTransferFeasibility returns 0-100", () => {
    const source = analyzeStyleProfile(AI_LIKE_TEXT, "Source AI");
    const target = analyzeStyleProfile(FRENCH_TEXT, "Target Human");
    const plan = createTransferPlan(source, target);
    const feasibility = estimateTransferFeasibility(plan);
    expect(feasibility).toBeGreaterThanOrEqual(0);
    expect(feasibility).toBeLessThanOrEqual(100);
  });

  it("estimateTransferFeasibility matches plan.overallFeasibility", () => {
    const source = analyzeStyleProfile(AI_LIKE_TEXT, "Source AI");
    const target = analyzeStyleProfile(FRENCH_TEXT, "Target Human");
    const plan = createTransferPlan(source, target);
    expect(estimateTransferFeasibility(plan)).toBe(plan.overallFeasibility);
  });
});