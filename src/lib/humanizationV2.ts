/**
 * Humanization V2 Types — Phase 5-6
 *
 * Extended type system for the humanization engine:
 * - 7 stylistic modes
 * - Progressive humanization (0-100 scale)
 * - Keyword / Citation / Terminology protection
 * - Before/After comparison
 * - Style preservation metrics
 */

// ── Humanization Modes ──────────────────────────────────────────

export type HumanizeModeV2 =
  | 'natural'
  | 'academic'
  | 'business'
  | 'journalistic'
  | 'creative'
  | 'seo'
  | 'technical'

export interface HumanizeModeConfig {
  id: HumanizeModeV2
  label: string
  labelFr: string
  description: string
  targetBurstiness: number
  targetVocabulary: number
  targetTransition: number
  formality: number
  prioritizedRules: string[]
  avoidedRules: string[]
}

export const HUMANIZE_MODES: Record<HumanizeModeV2, HumanizeModeConfig> = {
  natural: {
    id: 'natural', label: 'Natural', labelFr: 'Naturel',
    description: 'Style conversationnel et décontracté, comme un humain qui écrit naturellement.',
    targetBurstiness: 70, targetVocabulary: 60, targetTransition: 30, formality: 20,
    prioritizedRules: ['burstiness', 'personalization', 'voice'],
    avoidedRules: ['perfection', 'structure'],
  },
  academic: {
    id: 'academic', label: 'Academic', labelFr: 'Académique',
    description: 'Style formel et précis, adapté aux travaux de recherche et publications.',
    targetBurstiness: 40, targetVocabulary: 70, targetTransition: 50, formality: 90,
    prioritizedRules: ['depth', 'vocabulary', 'structure'],
    avoidedRules: ['personalization', 'voice'],
  },
  business: {
    id: 'business', label: 'Business', labelFr: 'Professionnel',
    description: "Style professionnel et concis, orienté vers l'action et la clarté.",
    targetBurstiness: 50, targetVocabulary: 55, targetTransition: 40, formality: 70,
    prioritizedRules: ['perfection', 'structure', 'depth'],
    avoidedRules: ['voice', 'personalization'],
  },
  journalistic: {
    id: 'journalistic', label: 'Journalistic', labelFr: 'Journalistique',
    description: "Style article, engageant avec un flux narratif captivant.",
    targetBurstiness: 65, targetVocabulary: 65, targetTransition: 35, formality: 40,
    prioritizedRules: ['voice', 'burstiness', 'depth'],
    avoidedRules: ['perfection', 'structure'],
  },
  creative: {
    id: 'creative', label: 'Creative', labelFr: 'Créatif',
    description: "Style littéraire et expressif, avec des structures de phrases variées.",
    targetBurstiness: 85, targetVocabulary: 80, targetTransition: 20, formality: 30,
    prioritizedRules: ['burstiness', 'vocabulary', 'voice', 'paraphrase'],
    avoidedRules: ['perfection', 'structure', 'transition'],
  },
  seo: {
    id: 'seo', label: 'SEO', labelFr: 'SEO',
    description: "Style optimisé pour les moteurs de recherche, avec des mots-clés intégrés naturellement.",
    targetBurstiness: 55, targetVocabulary: 50, targetTransition: 45, formality: 50,
    prioritizedRules: ['structure', 'depth', 'perfection'],
    avoidedRules: ['voice', 'personalization'],
  },
  technical: {
    id: 'technical', label: 'Technical', labelFr: 'Technique',
    description: "Style documentation, précis et structuré, adapté aux guides et manuels.",
    targetBurstiness: 35, targetVocabulary: 60, targetTransition: 55, formality: 80,
    prioritizedRules: ['perfection', 'structure', 'vocabulary', 'depth'],
    avoidedRules: ['voice', 'personalization', 'paraphrase'],
  },
}

// ── Progressive Humanization ────────────────────────────────────

export type HumanizationLevel = 0 | 25 | 50 | 75 | 100

export interface ProgressiveConfig {
  level: HumanizationLevel
  label: string
  description: string
  intensityFilter: ('light' | 'moderate' | 'aggressive')[]
  maxRulesPerPass: number
  structuralChanges: boolean
  vocabularyChanges: boolean
  connectorChanges: boolean
}

export const PROGRESSIVE_LEVELS: Record<HumanizationLevel, ProgressiveConfig> = {
  0: { level: 0, label: 'Aucune', description: 'Aucune modification appliquée.', intensityFilter: [], maxRulesPerPass: 0, structuralChanges: false, vocabularyChanges: false, connectorChanges: false },
  25: { level: 25, label: 'Légère', description: 'Modifications superficielles : quelques connecteurs et formulations.', intensityFilter: ['light'], maxRulesPerPass: 5, structuralChanges: false, vocabularyChanges: false, connectorChanges: true },
  50: { level: 50, label: 'Modérée', description: 'Modifications notables : connecteurs, formulations, quelques substitutions.', intensityFilter: ['light', 'moderate'], maxRulesPerPass: 10, structuralChanges: false, vocabularyChanges: true, connectorChanges: true },
  75: { level: 75, label: 'Poussée', description: 'Modifications profondes : restructuration partielle, substitutions étendues.', intensityFilter: ['light', 'moderate', 'aggressive'], maxRulesPerPass: 20, structuralChanges: true, vocabularyChanges: true, connectorChanges: true },
  100: { level: 100, label: 'Maximale', description: 'Transformation complète : restructuration totale, toutes les règles appliquées.', intensityFilter: ['light', 'moderate', 'aggressive'], maxRulesPerPass: Infinity, structuralChanges: true, vocabularyChanges: true, connectorChanges: true },
}

// ── Protection System ───────────────────────────────────────────

export interface ProtectionConfig {
  protectedKeywords: string[]
  protectCitations: boolean
  protectReferences: boolean
  protectedDomains: TerminologyDomain[]
}

export type TerminologyDomain = 'medical' | 'legal' | 'programming' | 'scientific'

export interface TerminologyDomainConfig {
  id: TerminologyDomain
  label: string
  labelFr: string
  patterns: RegExp[]
  examples: string[]
}

export const TERMINOLOGY_DOMAINS: Record<TerminologyDomain, TerminologyDomainConfig> = {
  medical: { id: 'medical', label: 'Medical', labelFr: 'Médical', patterns: [/\b\d+mg\b/gi, /\b\d+ml\b/gi, /(?:ibuprofen|acetaminophen|amoxicillin)/gi], examples: ['ibuprofen 200mg', 'ml de solution'] },
  legal: { id: 'legal', label: 'Legal', labelFr: 'Juridique', patterns: [/\barticle\s+\d+\b/gi, /\balinéa\s+\d+\b/gi, /(?:selon|conformément)\s+à\s+la\s+loi/gi], examples: ['Article 1234', 'alinéa 2'] },
  programming: { id: 'programming', label: 'Programming', labelFr: 'Programmation', patterns: [/\b(?:const|let|var|function|return|import|export|class)\b/g, /\b[A-Z_]{2,}\b/g], examples: ['const data =', 'npm install'] },
  scientific: { id: 'scientific', label: 'Scientific', labelFr: 'Scientifique', patterns: [/\bp\s*<\s*0\.05\b/g, /\b\d+\.?\d*\s*(?:°C|°F|K|Pa)\b/g], examples: ['p < 0.05', '37°C'] },
}

// ── Style Preservation ──────────────────────────────────────────

export interface StylePreservationMetrics {
  vocabularyBefore: number
  vocabularyAfter: number
  toneBefore: number
  toneAfter: number
  intentPreservation: number
  meaningPreservation: number
}

// ── Before/After Comparison ─────────────────────────────────────

export interface BeforeAfterComparison {
  originalText: string
  humanizedText: string
  diffs: DiffSegment[]
  stats: {
    wordsModified: number
    sentencesTouched: number
    totalSentences: number
    modificationPercent: number
  }
  stylePreservation: StylePreservationMetrics
}

export interface DiffSegment {
  type: 'equal' | 'insert' | 'delete' | 'replace'
  original?: string
  replacement?: string
  startOffset: number
  endOffset: number
}