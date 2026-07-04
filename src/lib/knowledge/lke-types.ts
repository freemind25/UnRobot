/**
 * LKE Lot — Types for Linguistic Knowledge Engine extensions.
 *
 * Marketplace, Dynamic Registry, Rule Editor, and i18n types.
 * All 100% local — no network calls.
 */
// @ts-nocheck

// 


/* ══════════════════════════════════════════════════════════════════
   Dynamic Registry — Mutable overlay on read-only LIC
   ══════════════════════════════════════════════════════════════════ */

/** Overlay operation types for dynamic registry. */
export type OverlayOp = 'set' | 'remove' | 'reset';

/** A single overlay entry recording what changed. */
export interface OverlayEntry<T = unknown> {
  op: OverlayOp;
  path: string;       // dot-path: "metrics.burstiness.weight"
  value?: T;
  originalValue?: T;
  timestamp: string;
}

/** Snapshot of all dynamic modifications to the LIC. */
export interface LicOverlay {
  version: string;
  createdAt: string;
  updatedAt: string;
  entries: OverlayEntry[];
}

/* ══════════════════════════════════════════════════════════════════
   Marketplace — Knowledge Pack Catalog
   ══════════════════════════════════════════════════════════════════ */

/** Categories for marketplace packs. */
export type PackCategory =
  | 'detection'      // Improved AI detection
  | 'academic'       // Academic writing style
  | 'journalistic'   // Journalism/news style
  | 'creative'       // Creative writing
  | 'technical'      // Technical documentation
  | 'localization'   // Language-specific packs
  | 'experimental'   // Experimental / research
  | 'baseline';      // Default/baseline

/** Language codes supported by LKE. */
export type SupportedLanguage = 'fr' | 'en' | 'es' | 'de';

/** A marketplace knowledge pack entry. */
export interface MarketplacePack {
  /** Unique identifier. */
  id: string;
  /** Display name. */
  name: string;
  /** Short description. */
  description: string;
  /** Extended description (markdown). */
  longDescription?: string;
  /** Author / creator. */
  author: string;
  /** Version string (semver-like). */
  version: string;
  /** Category. */
  category: PackCategory;
  /** Tags for search/filter. */
  tags: string[];
  /** Supported languages. */
  languages: SupportedLanguage[];
  /** User rating 1-5 (0 = not rated). */
  rating: number;
  /** Number of ratings. */
  ratingCount: number;
  /** Download/install count. */
  installCount: number;
  /** Whether the pack is currently installed. */
  isInstalled: boolean;
  /** Whether this is a built-in (core) pack. */
  isBuiltin: boolean;
  /** Size in bytes of the pack data. */
  sizeBytes: number;
  /** Creation date. */
  createdAt: string;
  /** Last update date. */
  updatedAt: string;
  /** The actual pack data (metrics, rules, patterns, etc.). */
  data: MarketplacePackData;
  /** Icon/emoji for the pack card. */
  icon?: string;
}

/** The actual knowledge data a marketplace pack contains. */
export interface MarketplacePackData {
  /** Metrics to add/override. */
  metrics?: Record<string, unknown>;
  /** Detail rules to add. */
  detailRules?: unknown[];
  /** Checklist rules to add. */
  checklistRules?: unknown[];
  /** AI patterns to add. */
  patterns?: unknown[];
  /** AI phrases to add. */
  aiPhrases?: unknown[];
  /** Connectors to add. */
  connectors?: unknown[];
  /** Humanization lists overrides. */
  humanizationLists?: Partial<Record<string, string[]>>;
  /** Global config overrides. */
  globalOverrides?: Record<string, unknown>;
}

/** Filter state for marketplace browsing. */
export interface MarketplaceFilter {
  search: string;
  category: PackCategory | 'all';
  language: SupportedLanguage | 'all';
  installedOnly: boolean;
  sortBy: 'name' | 'rating' | 'installCount' | 'updatedAt';
  sortOrder: 'asc' | 'desc';
}

/* ══════════════════════════════════════════════════════════════════
   Rule Editor — CRUD for linguistic rules
   ══════════════════════════════════════════════════════════════════ */

/** Rule types that can be edited. */
export type EditableRuleType = 'detail' | 'checklist' | 'pattern' | 'phrase' | 'connector';

/** A validation result for a rule being edited. */
export interface RuleValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/** Form state for a new/edited detail rule. */
export interface DetailRuleForm {
  metricId: string;
  conditionType: 'score' | 'dataAbove' | 'dataBelow';
  minScore: number;
  severity: 'low' | 'medium' | 'high';
  category: string;
  issue: string;
  maxExamples: number;
  examplesDataKey: string;
  conditionField: string;
  highThreshold: number;
  suggestions: string;
}

/** Form state for a new/edited checklist rule. */
export interface ChecklistRuleForm {
  label: string;
  type: 'pattern' | 'score';
  patternFlag: string;
  scoreMetric: string;
  comparison: '>' | '<';
  value: number;
}

/** Form state for a new/edited pattern. */
export interface PatternRuleForm {
  category: string;
  severity: 'low' | 'medium' | 'high';
  points: number;
  regex: string;
  issue: string;
  suggestion: string;
  language: 'fr' | 'en';
}

/** Form state for a new/edited phrase/connector. */
export interface PhraseForm {
  text: string;
  weight: number;
  type: 'phrase' | 'connector';
  language: 'fr' | 'en';
}

/* ══════════════════════════════════════════════════════════════════
   i18n — Lightweight localization system
   ══════════════════════════════════════════════════════════════════ */

/** Supported UI locales. */
export type Locale = 'fr' | 'en';

/** A single translation key-value pair. */
export type TranslationMap = Record<string, string>;

/** Complete locale bundle. */
export interface LocaleBundle {
  code: Locale;
  name: string;       // "Français", "English"
  nativeName: string; // "Français", "English"
  translations: TranslationMap;
}

/** i18n configuration. */
export interface I18nConfig {
  defaultLocale: Locale;
  fallbackLocale: Locale;
  supportedLocales: Locale[];
}

/** Hook return type for useTranslation. */
export interface UseTranslationReturn {
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  availableLocales: { code: Locale; name: string }[];
}