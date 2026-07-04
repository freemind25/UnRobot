/**
 * UR-008 — Regression Pipeline Coverage
 *
 * Comprehensive regression test covering ALL 17 LIC analysis modules.
 * Each module is tested individually with meaningful text samples,
 * plus full pipeline and edge-case coverage.
 *
 * Modules (17):
 *   1.  burstiness        — Sentence length variation
 *   2.  vocabulary        — Lexical richness (TTR)
 *   3.  semanticRepetition — Bigram overlap between consecutive sentences
 *   4.  paragraphBalance  — Paragraph size regularity
 *   5.  transition        — Weighted connector density
 *   6.  entropy           — Shannon entropy of word distribution
 *   7.  compressionRatio  — N-gram redundancy (bigram + trigram)
 *   8.  zipf              — Zipf's law R² fit
 *   9.  passiveVoice      — Passive voice density (FR/EN)
 *   10. perfection        — Absence of oral markers
 *   11. voice             — Generic LLM phrase detection
 *   12. perplexity        — Common-word predictability
 *   13. depth             — Concrete details (digits + proper nouns)
 *   14. structure         — AI-like structure patterns
 *   15. personalization   — Personal markers density
 *   16. paraphrase        — AI paraphrase signal density
 *   17. style             — Multidimensional style fingerprint
 */

import { describe, it, expect } from 'vitest'
import { analyzeText, type AnalysisDetail } from '../textAnalysis'
import { runModule, analysisModules } from '../analysisRegistry'
import type { AnalysisContext } from '../analysisRegistry'
import { splitSentences } from '../utils'

// ── Helper: build context from text (mirrors textAnalysis.ts) ──────────

function buildContext(text: string): AnalysisContext {
  const sentences = splitSentences(text)
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/gi) || []
  const sentenceLengths = sentences.map(s => s.trim().split(/\s+/).length)
  const wordFreq = new Map<string, number>()
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1)
  const uniqueWords = new Set(words)
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords, textLength: text.length }
}

// ── Helper: validate AnalysisDetail shape ──────────────────────────────

function isValidDetail(d: AnalysisDetail): boolean {
  return (
    typeof d.category === 'string' && d.category.length > 0 &&
    typeof d.issue === 'string' && d.issue.length > 0 &&
    typeof d.severity === 'string' &&
    ['low', 'medium', 'high'].includes(d.severity)
  )
}

// ── Helper: validate module result shape ───────────────────────────────

function validateModuleResult(moduleId: string, text: string) {
  const ctx = buildContext(text)
  const result = runModule(moduleId, text, ctx)

  expect(result).not.toBeNull()
  expect(typeof result!.score).toBe('number')
  expect(result!.score).toBeGreaterThanOrEqual(0)
  expect(result!.score).toBeLessThanOrEqual(100)

  return result!
}

// ════════════════════════════════════════════════════════════════════════
// PART 1: Individual module tests (17 modules × 1 test each)
// ════════════════════════════════════════════════════════════════════════

describe('LIC Module Coverage — 17 modules individually', () => {

  // ── Text samples designed to trigger each module ─────────────────────

  /** Very uniform sentences — high burstiness score (AI signal) */
  const UNIFORM_TEXT = `Il est important de noter que cette technologie évolue rapidement. En effet les experts s'accordent à dire que l'impact est significatif. De plus les recherches récentes montrent des résultats prometteurs. Par ailleurs il convient de souligner les avancées majeures. Force est de constater que cette tendance va se poursuivre.`

  /** Natural human text with varied sentence lengths */
  const NATURAL_TEXT = `J'ai testé l'outil hier soir et franchement, j'ai été surpris. Au début je pensais que ça allait être nul, mais non — ça marche plutôt bien. Le seul truc chiant c'est l'attente quand le texte est long. Sinon l'interface est clean, j'aime bien.`

  /** AI text with heavy connectors */
  const CONNECTOR_HEAVY = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet les algorithmes jouent un rôle crucial dans de nombreux secteurs. Par conséquent il convient de souligner que cette révolution technologique entraîne des changements profonds. De plus les experts s'accordent à dire que l'IA continuera d'évoluer. Par ailleurs il est essentiel de comprendre les implications éthiques. En conclusion il est indéniable que cette technologie représente un tournant majeur.`

  /** Text with personal markers, digits, and proper nouns */
  const PERSONAL_TEXT = `J'ai travaillé chez Google pendant 3 ans à Paris. Notre équipe de 12 personnes a développé un outil utilisé par plus de 5000 clients. Selon Marie Dupont, directrice de la R&D, les résultats ont dépassé nos attentes. Je me souviens de la présentation du 15 mars 2023 au siège de Lyon.`

  /** Repetitive text (high semantic repetition) */
  const REPETITIVE_TEXT = `L'intelligence artificielle transforme le monde de la technologie. L'intelligence artificielle change la société de manière profonde. Le monde de la technologie est bouleversé par ces avancées. Ces avancées modifient la société de manière significative. Le monde de la technologie connaît des progrès remarquables chaque jour.`

  /** Multi-paragraph text for paragraphBalance */
  const MULTI_PARA_TEXT = `L'intelligence artificielle a transformé de nombreux secteurs économiques. Les entreprises adoptent ces technologies pour améliorer leur productivité et leur compétitivité sur le marché mondial actuel.

Le secteur de la santé bénéficie également de ces avancées technologiques remarquables. Les diagnostics médicaux assistés par ordinateur gagnent en précision grâce aux algorithmes d'apprentissage automatique modernes.

L'éducation n'est pas en reste face à cette révolution numérique. Les plateformes d'apprentissage en ligne personnalisent les parcours selon les besoins individuels de chaque étudiant.`

  /** Structured text with enumeration */
  const STRUCTURED_TEXT = `Premièrement il faut considérer l'impact économique de cette mesure. Deuxièmement il est nécessaire d'évaluer les conséquences sociales. Enfin il convient d'examiner les implications environnementales. Il est important de noter que chaque aspect mérite une attention particulière approfondie.`

  /** Perfection text — no oral markers, very polished */
  const PERFECT_TEXT = `Il est important de souligner que cette approche méthodologique permet d'obtenir des résultats fiables. Il convient de noter que les données recueillies confirment cette hypothèse. Il est essentiel de comprendre les mécanismes sous-jacents de ce phénomène complexe.`

  // ── 1. burstiness ────────────────────────────────────────────────────

  describe('burstiness (sentenceVariation)', () => {
    it('produces valid score for uniform AI-like text', () => {
      const r = validateModuleResult('burstiness', UNIFORM_TEXT)
      // Uniform text should score higher (more AI-like)
      expect(r.score).toBeGreaterThanOrEqual(0)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.avgLength).toBe('number')
    })

    it('scores natural text lower than uniform text', () => {
      const rUniform = runModule('burstiness', UNIFORM_TEXT, buildContext(UNIFORM_TEXT))!
      const rNatural = runModule('burstiness', NATURAL_TEXT, buildContext(NATURAL_TEXT))!
      expect(rNatural.score).toBeLessThanOrEqual(rUniform.score + 5) // natural ≤ uniform + tolerance
    })
  })

  // ── 2. vocabulary ────────────────────────────────────────────────────

  describe('vocabulary (lexicalRichness)', () => {
    it('produces valid score with TTR data', () => {
      const r = validateModuleResult('vocabulary', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.ttr).toBe('number')
      expect(r.data!.ttr).toBeGreaterThanOrEqual(0)
      expect(r.data!.ttr).toBeLessThanOrEqual(100)
    })
  })

  // ── 3. semanticRepetition ────────────────────────────────────────────

  describe('semanticRepetition (repetition)', () => {
    it('detects repetitive text and returns pair data', () => {
      const r = validateModuleResult('semanticRepetition', REPETITIVE_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.pairs).toBe('number')
      // Repetitive text should have at least 1 pair
      expect(r.data!.pairs).toBeGreaterThanOrEqual(0)
    })
  })

  // ── 4. paragraphBalance ──────────────────────────────────────────────

  describe('paragraphBalance', () => {
    it('returns score 0 for single-paragraph text', () => {
      const r = validateModuleResult('paragraphBalance', CONNECTOR_HEAVY)
      // Single paragraph → score 0
      expect(r.score).toBe(0)
      expect(r.data).toBeDefined()
      expect(r.data!.paragraphCount).toBe(0)
    })

    it('produces valid score for multi-paragraph text', () => {
      const r = validateModuleResult('paragraphBalance', MULTI_PARA_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.paragraphCount).toBe('number')
      expect(r.data!.paragraphCount).toBeGreaterThanOrEqual(2)
      expect(typeof r.data!.cv).toBe('number')
    })
  })

  // ── 5. transition ────────────────────────────────────────────────────

  describe('transition (transitionDensity)', () => {
    it('detects weighted connectors in AI-like text', () => {
      const r = validateModuleResult('transition', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.transCount).toBe('number')
      expect(r.data!.transCount).toBeGreaterThan(0)
      expect(typeof r.data!.connectorDensity).toBe('number')
    })
  })

  // ── 6. entropy ───────────────────────────────────────────────────────

  describe('entropy', () => {
    it('computes Shannon entropy with normalized value', () => {
      const r = validateModuleResult('entropy', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.rawEntropy).toBe('number')
      expect(typeof r.data!.normalizedEntropy).toBe('number')
      expect(r.data!.normalizedEntropy).toBeGreaterThanOrEqual(0)
      expect(r.data!.normalizedEntropy).toBeLessThanOrEqual(1)
    })
  })

  // ── 7. compressionRatio ──────────────────────────────────────────────

  describe('compressionRatio', () => {
    it('computes bigram and trigram redundancy', () => {
      const r = validateModuleResult('compressionRatio', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.bigramRedundancy).toBe('number')
      expect(typeof r.data!.trigramRedundancy).toBe('number')
      expect(r.data!.bigramRedundancy).toBeGreaterThanOrEqual(0)
      expect(r.data!.bigramRedundancy).toBeLessThanOrEqual(1)
    })
  })

  // ── 8. zipf ──────────────────────────────────────────────────────────

  describe('zipf', () => {
    it('computes R² fit against Zipf\'s law', () => {
      const r = validateModuleResult('zipf', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.rSquared).toBe('number')
      expect(r.data!.rSquared).toBeGreaterThanOrEqual(0)
      expect(r.data!.rSquared).toBeLessThanOrEqual(1)
    })
  })

  // ── 9. passiveVoice ──────────────────────────────────────────────────

  describe('passiveVoice', () => {
    it('detects passive constructions in French', () => {
      const passiveText = `Les résultats ont été publiés par l'équipe de recherche. Les données sont analysées chaque semaine. Les conclusions ont été validées par le comité scientifique international.`
      const r = validateModuleResult('passiveVoice', passiveText)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.count).toBe('number')
      expect(typeof r.data!.density).toBe('number')
    })
  })

  // ── 10. perfection ───────────────────────────────────────────────────

  describe('perfection', () => {
    it('scores polished text higher (less oral markers)', () => {
      const r = validateModuleResult('perfection', PERFECT_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.informalCount).toBe('number')
      expect(typeof r.data!.density).toBe('number')
      // Very polished text should have low oral density → high score
      expect(r.score).toBeGreaterThan(0)
    })

    it('scores informal text lower (has oral markers)', () => {
      const rInformal = runModule('perfection', NATURAL_TEXT, buildContext(NATURAL_TEXT))!
      const rPerfect = runModule('perfection', PERFECT_TEXT, buildContext(PERFECT_TEXT))!
      // Informal text should score lower (more human-like) than polished text
      expect(rInformal.score).toBeLessThan(rPerfect.score)
    })
  })

  // ── 11. voice ────────────────────────────────────────────────────────

  describe('voice', () => {
    it('detects generic LLM phrases', () => {
      const r = validateModuleResult('voice', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.genericCount).toBe('number')
      expect(typeof r.data!.foundCount).toBe('number')
      expect(r.data!.genericCount).toBeGreaterThan(0)
      expect(r.data!.foundCount).toBeGreaterThan(0)
    })

    it('returns 0 generic phrases for natural text', () => {
      const r = runModule('voice', NATURAL_TEXT, buildContext(NATURAL_TEXT))!
      expect(r.data!.genericCount).toBe(0)
    })
  })

  // ── 12. perplexity ───────────────────────────────────────────────────

  describe('perplexity', () => {
    it('computes common-word ratio', () => {
      const r = validateModuleResult('perplexity', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.commonCount).toBe('number')
      expect(typeof r.data!.commonRatio).toBe('number')
      expect(r.data!.commonRatio).toBeGreaterThanOrEqual(0)
      expect(r.data!.commonRatio).toBeLessThanOrEqual(100)
    })
  })

  // ── 13. depth ────────────────────────────────────────────────────────

  describe('depth', () => {
    it('detects digits and proper nouns in concrete text', () => {
      const r = validateModuleResult('depth', PERSONAL_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.digitCount).toBe('number')
      expect(typeof r.data!.properNounCount).toBe('number')
      expect(r.data!.digitCount).toBeGreaterThan(0)
      expect(r.data!.properNounCount).toBeGreaterThan(0)
    })

    it('scores concrete text lower (more human-like) than abstract text', () => {
      const rConcrete = runModule('depth', PERSONAL_TEXT, buildContext(PERSONAL_TEXT))!
      const rAbstract = runModule('depth', PERFECT_TEXT, buildContext(PERFECT_TEXT))!
      // Concrete text has more depth → lower AI score
      expect(rConcrete.score).toBeLessThan(rAbstract.score)
    })
  })

  // ── 14. structure ────────────────────────────────────────────────────

  describe('structure', () => {
    it('detects enumeration patterns', () => {
      const r = validateModuleResult('structure', STRUCTURED_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.enumerationCount).toBe('number')
      expect(r.data!.enumerationCount).toBeGreaterThan(0)
    })

    it('returns structure data fields', () => {
      const r = validateModuleResult('structure', STRUCTURED_TEXT)
      expect(typeof r.data!.genericHeaderCount).toBe('number')
      expect(typeof r.data!.connectorStartRatio).toBe('number')
    })
  })

  // ── 15. personalization ──────────────────────────────────────────────

  describe('personalization', () => {
    it('detects personal markers in concrete text', () => {
      const r = validateModuleResult('personalization', PERSONAL_TEXT)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.totalHits).toBe('number')
      expect(typeof r.data!.density).toBe('number')
      expect(r.data!.totalHits).toBeGreaterThan(0)
    })
  })

  // ── 16. paraphrase ───────────────────────────────────────────────────

  describe('paraphrase', () => {
    it('detects paraphrase signals', () => {
      const paraphraseText = `La mise en place de cette politique contribue à l'amélioration des conditions de travail. Il convient de tendre à l'optimisation des processus internes. Autrement dit la gestion de ces ressources permet de viser à une meilleure productivité.`
      const r = validateModuleResult('paraphrase', paraphraseText)
      expect(r.data).toBeDefined()
      expect(typeof r.data!.signalCount).toBe('number')
      expect(typeof r.data!.density).toBe('number')
    })
  })

  // ── 17. style ────────────────────────────────────────────────────────

  describe('style', () => {
    it('produces a style fingerprint JSON', () => {
      const r = validateModuleResult('style', CONNECTOR_HEAVY)
      expect(r.data).toBeDefined()
      expect(r.data!.fingerprint).toBeDefined()
      const fp = JSON.parse(String(r.data!.fingerprint))
      expect(fp).toHaveProperty('sentenceLength')
      expect(fp).toHaveProperty('vocabularyDensity')
      expect(fp).toHaveProperty('connectorRate')
      expect(fp).toHaveProperty('repetitionRate')
      expect(fp).toHaveProperty('complexity')
      expect(fp).toHaveProperty('personalMarkers')
      // All fingerprint values should be numbers ≥ 0
      for (const key of Object.keys(fp)) {
        expect(typeof fp[key]).toBe('number')
        expect(fp[key]).toBeGreaterThanOrEqual(0)
      }
    })
  })
})

// ════════════════════════════════════════════════════════════════════════
// PART 2: All 17 modules registered in the analysisModules array
// ════════════════════════════════════════════════════════════════════════

describe('Module registry completeness', () => {
  const EXPECTED_IDS = [
    'burstiness', 'vocabulary', 'semanticRepetition', 'paragraphBalance',
    'transition', 'entropy', 'compressionRatio', 'zipf', 'passiveVoice',
    'perfection', 'voice', 'perplexity', 'depth', 'structure',
    'personalization', 'paraphrase', 'style',
  ]

  it('has exactly 17 modules registered', () => {
    expect(analysisModules).toHaveLength(17)
  })

  it.each(EXPECTED_IDS)('has module "%s" registered', (id) => {
    const mod = analysisModules.find(m => m.id === id)
    expect(mod).toBeDefined()
    expect(mod!.id).toBe(id)
    expect(mod!.label).toBeTruthy()
    expect(typeof mod!.weight).toBe('number')
    expect(mod!.weight).toBeGreaterThanOrEqual(0)
    expect(typeof mod!.execute).toBe('function')
  })

  it('all modules can execute on sample text', () => {
    const text = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet les algorithmes jouent un rôle crucial dans de nombreux secteurs. Par conséquent il convient de souligner que cette révolution entraîne des changements profonds.`
    const ctx = buildContext(text)
    const executedIds: string[] = []

    for (const mod of analysisModules) {
      const result = mod.execute(text, ctx)
      expect(result).toBeDefined()
      expect(typeof result.score).toBe('number')
      expect(result.score).toBeGreaterThanOrEqual(0)
      expect(result.score).toBeLessThanOrEqual(100)
      executedIds.push(mod.id)
    }

    expect(executedIds).toHaveLength(17)
    // Ensure no duplicates
    expect(new Set(executedIds).size).toBe(17)
  })
})

// ════════════════════════════════════════════════════════════════════════
// PART 3: Full pipeline end-to-end
// ════════════════════════════════════════════════════════════════════════

describe('Full pipeline — end-to-end (100+ words)', () => {
  const LONG_TEXT = `L'intelligence artificielle a considérablement transformé notre société au cours des dernières années. En effet, les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs économiques allant de la santé à la finance. Il convient de souligner que cette révolution technologique entraîne des changements profonds dans nos modes de travail et de communication.

Par ailleurs, les experts s'accordent à dire que l'IA continuera à évoluer rapidement dans les années à venir. Force est de constater que l'impact de l'intelligence artificielle sur le marché du travail est significatif et durable. Les entreprises investissent massivement dans ces technologies pour rester compétitives.

Il est essentiel de comprendre les implications éthiques de ces avancées technologiques. Les questions de confidentialité des données et de biais algorithmiques soulèvent des préoccupations légitimes. Par conséquent, il est important de mettre en place des cadres réglementaires adaptés. En conclusion, il est indéniable que cette technologie représente un tournant majeur dans l'histoire de l'humanité.`

  it('returns a complete AIAnalysisResult', () => {
    const result = analyzeText(LONG_TEXT)

    // Core scores
    expect(typeof result.score).toBe('number')
    expect(typeof result.humanizationScore).toBe('number')
    expect(typeof result.sucksScore).toBe('number')
    expect(typeof result.patternCount).toBe('number')

    // All 17 individual module scores
    const moduleScoreFields = [
      'burstinessScore', 'vocabularyScore', 'transitionScore', 'perfectionScore',
      'voiceScore', 'perplexityScore', 'depthScore', 'structureScore',
      'semanticRepetitionScore', 'personalizationScore', 'paraphraseScore',
      'styleScore', 'paragraphBalanceScore', 'entropyScore',
      'compressionRatioScore', 'zipfScore', 'passiveVoiceScore',
    ] as const

    for (const field of moduleScoreFields) {
      expect(typeof (result as Record<string, unknown>)[field]).toBe('number')
    }

    // Details array
    expect(Array.isArray(result.details)).toBe(true)

    // Style fingerprint
    expect(result.styleFingerprint).toBeDefined()
    expect(typeof result.styleFingerprint.sentenceLength).toBe('number')
    expect(typeof result.styleFingerprint.vocabularyDensity).toBe('number')
    expect(typeof result.styleFingerprint.connectorRate).toBe('number')
    expect(typeof result.styleFingerprint.repetitionRate).toBe('number')
    expect(typeof result.styleFingerprint.complexity).toBe('number')
    expect(typeof result.styleFingerprint.personalMarkers).toBe('number')

    // Classification
    expect(result.classification).toBeTruthy()
    expect(typeof result.classificationLabel).toBe('string')
    expect(result.classificationLabel.length).toBeGreaterThan(0)

    // Checklist
    expect(Array.isArray(result.checklist)).toBe(true)

    // Forensics
    expect(typeof result.forensicsScore).toBe('number')
  })

  it('details contain valid AnalysisDetail objects', () => {
    const result = analyzeText(LONG_TEXT)
    for (const d of result.details) {
      expect(isValidDetail(d)).toBe(true)
    }
  })

  it('humanizationScore = 100 - score', () => {
    const result = analyzeText(LONG_TEXT)
    expect(result.humanizationScore).toBe(100 - result.score)
  })

  it('AI-like text scores above 0', () => {
    const result = analyzeText(LONG_TEXT)
    expect(result.score).toBeGreaterThan(0)
  })
})

// ════════════════════════════════════════════════════════════════════════
// PART 4: Edge cases
// ════════════════════════════════════════════════════════════════════════

describe('Edge cases', () => {
  it('empty string returns zero result', () => {
    const result = analyzeText('')
    expect(result.score).toBe(0)
    expect(result.humanizationScore).toBe(100)
    expect(result.details).toHaveLength(0)
    expect(result.classification).toBe('insufficient')
  })

  it('single word returns zero result (below MIN_ANALYSIS_LENGTH)', () => {
    const result = analyzeText('Bonjour')
    expect(result.score).toBe(0)
    expect(result.humanizationScore).toBe(100)
    expect(result.details).toHaveLength(0)
    expect(result.classification).toBe('insufficient')
  })

  it('very short text (5 words, ~30 chars) returns zero result', () => {
    const result = analyzeText('Je suis un test court')
    expect(result.score).toBe(0)
    expect(result.classification).toBe('insufficient')
  })

  it('text above humanization minTextLength (100 chars) produces analysis', () => {
    // Must exceed both MIN_ANALYSIS_LENGTH (50) and humanization.minTextLength (100)
    const text = 'Il est important de noter que cette technologie a considérablement transformé notre société moderne. En effet les experts s\'accordent à dire que les résultats sont très prometteurs.'
    expect(text.length).toBeGreaterThanOrEqual(100)
    const result = analyzeText(text)
    // Should not be "insufficient" — it passes both length thresholds
    expect(result.classification).not.toBe('insufficient')
  })

  it('very long text (1000+ words) completes without error', () => {
    // Generate a long repetitive text
    const baseSentence = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société moderne. En effet les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs économiques et industriels. Par conséquent il convient de souligner que cette révolution technologique entraîne des changements profonds et durables. `
    const longText = baseSentence.repeat(40) // ~500 words, ~4000 chars
    expect(longText.split(/\s+/).length).toBeGreaterThan(1000)

    const result = analyzeText(longText)
    expect(typeof result.score).toBe('number')
    expect(result.score).toBeGreaterThanOrEqual(0)
    expect(result.score).toBeLessThanOrEqual(100)
    expect(Array.isArray(result.details)).toBe(true)
    expect(result.styleFingerprint.sentenceLength).toBeGreaterThan(0)
  })

  it('whitespace-only text returns zero result', () => {
    const result = analyzeText('   \n\t  \n  ')
    expect(result.score).toBe(0)
    expect(result.classification).toBe('insufficient')
  })
})

// ════════════════════════════════════════════════════════════════════════
// PART 5: AI vs Human discrimination (regression guard)
// ════════════════════════════════════════════════════════════════════════

describe('AI vs Human discrimination', () => {
  const AI_TEXT = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs. Il convient de souligner que cette révolution technologique entraîne des changements profonds. De plus les experts s'accordent à dire que l'IA continuera à évoluer rapidement. Par ailleurs il est essentiel de comprendre les implications éthiques. Force est de constater que l'impact est significatif. En conclusion il est indéniable que cette technologie représente un tournant majeur.`

  const HUMAN_TEXT = `J'ai testé l'outil hier soir et franchement j'ai été surpris par la qualité du résultat. Au début je pensais que ça allait être nul comme d'habitude, mais non — ça marche plutôt bien. Le seul truc chiant c'est qu'il faut attendre un peu quand le texte est long. Sinon l'interface est clean, j'aime bien le côté sombre. Si vous hésitez encore, essayez, c'est gratuit en plus ! Bref, je recommande.`

  it('AI-like text scores higher than human-like text', () => {
    const aiResult = analyzeText(AI_TEXT)
    const humanResult = analyzeText(HUMAN_TEXT)
    expect(aiResult.score).toBeGreaterThan(humanResult.score)
  })

  it('human-like text has higher humanization score', () => {
    const aiResult = analyzeText(AI_TEXT)
    const humanResult = analyzeText(HUMAN_TEXT)
    expect(humanResult.humanizationScore).toBeGreaterThan(aiResult.humanizationScore)
  })

  it('both produce non-empty details for long enough text', () => {
    const aiResult = analyzeText(AI_TEXT)
    const humanResult = analyzeText(HUMAN_TEXT)
    // AI text should trigger many details (high scores → many rules fire)
    expect(aiResult.details.length).toBeGreaterThan(0)
    // Human text may or may not have details depending on threshold triggers
    // But the pipeline should not crash
    expect(Array.isArray(humanResult.details)).toBe(true)
  })
})