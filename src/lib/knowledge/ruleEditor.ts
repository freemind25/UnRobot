/**
 * Rule Editor Engine — CRUD operations for linguistic rules.
 *
 * Provides validation, creation, and management of:
 * - Detail rules (analysis report triggers)
 * - Checklist rules (SUCKS verification)
 * - AI patterns (regex-based detection)
 * - AI phrases and connectors (weighted lists)
 *
 * All operations work through the Dynamic Registry overlay.
 */
// @ts-nocheck

// 


import type {
  DetailRuleForm,
  ChecklistRuleForm,
  PatternRuleForm,
  PhraseForm,
  RuleValidation,
} from './lke-types';
import type { DetailRule, ChecklistRule, PatternDef, WeightedPhrase, WeightedConnector } from './types';
import {
  addDetailRule,
  removeDetailRule,
  updateDetailRule,
  addChecklistRule,
  removeChecklistRule,
  addPattern,
  removeAddedPattern,
  addAiPhrase,
  removeAddedPhrase,
  addConnector,
  removeAddedConnector,
} from './dynamicRegistry';
import { knowledge } from './registry';

/* ══════════════════════════════════════════════════════════════════
   Validation Functions
   ══════════════════════════════════════════════════════════════════ */

/**
 * Validate a detail rule form.
 */
export function validateDetailRule(form: DetailRuleForm): RuleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!form.metricId.trim()) {
    errors.push('L\'identifiant de métrique est requis');
  } else {
    // Verify metric exists
    try {
      knowledge.metric(form.metricId);
    } catch {
      errors.push(`Métrique inconnue : "${form.metricId}"`);
    }
  }

  if (form.minScore < 0 || form.minScore > 100) {
    errors.push('Le seuil (minScore) doit être entre 0 et 100');
  }

  if (!form.category.trim()) {
    errors.push('La catégorie est requise');
  }

  if (!form.issue.trim()) {
    errors.push('La description du problème est requise');
  }

  if (form.highThreshold !== undefined && form.highThreshold > 0 && form.conditionType === 'dataAbove') {
    if (form.highThreshold <= form.minScore) {
      warnings.push('Le seuil secondaire (highThreshold) est <= au seuil principal');
    }
  }

  if (form.conditionType !== 'score' && !form.conditionField.trim()) {
    errors.push('Le champ de condition (conditionField) est requis pour les types dataAbove/dataBelow');
  }

  if (form.maxExamples < 0) {
    errors.push('Le nombre max d\'exemples ne peut être négatif');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validate a checklist rule form.
 */
export function validateChecklistRule(form: ChecklistRuleForm): RuleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!form.label.trim()) {
    errors.push('Le label est requis');
  }

  if (form.type === 'pattern' && !form.patternFlag.trim()) {
    errors.push('Le pattern flag est requis pour le type "pattern"');
  }

  if (form.type === 'score') {
    if (!form.scoreMetric.trim()) {
      errors.push('La métrique est requise pour le type "score"');
    } else {
      try {
        knowledge.metric(form.scoreMetric);
      } catch {
        errors.push(`Métrique inconnue : "${form.scoreMetric}"`);
      }
    }

    if (form.value < 0 || form.value > 100) {
      errors.push('La valeur de seuil doit être entre 0 et 100');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validate a pattern rule form.
 */
export function validatePatternRule(form: PatternRuleForm): RuleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!form.regex.trim()) {
    errors.push('L\'expression régulière est requise');
  } else {
    try {
      new RegExp(form.regex);
    } catch (e) {
      errors.push(`Expression régulière invalide : ${(e as Error).message}`);
    }
  }

  if (!form.category.trim()) {
    errors.push('La catégorie est requise');
  }

  if (!form.issue.trim()) {
    errors.push('La description du problème est requise');
  }

  if (form.points < 0 || form.points > 100) {
    errors.push('Les points doivent être entre 0 et 100');
  }

  // Warn about common regex issues
  if (form.regex.includes('.*.*')) {
    warnings.push('L\'expression contient ".*.*" — vérifiez qu\'elle n\'est pas trop permissive');
  }
  if (form.regex.startsWith('^') && form.regex.endsWith('$') && form.regex.length < 15) {
    warnings.push('Le pattern est très court avec ancres — pourrait ne matcher que des phrases très spécifiques');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validate a phrase/connector form.
 */
export function validatePhrase(form: PhraseForm): RuleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!form.text.trim()) {
    errors.push('Le texte est requis');
  }

  if (form.text.trim().length < 2) {
    errors.push('Le texte doit contenir au moins 2 caractères');
  }

  if (form.weight < 1 || form.weight > 5) {
    errors.push('Le poids doit être entre 1 et 5');
  }

  // Check for duplicates
  const allPhrases = knowledge.aiPhrases();
  const allConnectors = knowledge.connectors();

  if (form.type === 'phrase') {
    if (allPhrases.some(p => p.phrase.toLowerCase() === form.text.trim().toLowerCase())) {
      warnings.push('Cette phrase existe déjà dans la liste de base');
    }
  } else {
    if (allConnectors.some(c => c.connector.toLowerCase() === form.text.trim().toLowerCase())) {
      warnings.push('Ce connecteur existe déjà dans la liste de base');
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/* ══════════════════════════════════════════════════════════════════
   Create Functions (validated creation)
   ══════════════════════════════════════════════════════════════════ */

/**
 * Create and add a detail rule from form data.
 */
export function createDetailRule(form: DetailRuleForm): { success: boolean; error?: string } {
  const validation = validateDetailRule(form);
  if (!validation.valid) {
    return { success: false, error: validation.errors[0] };
  }

  const rule: DetailRule = {
    metricId: form.metricId,
    conditionType: form.conditionType,
    minScore: form.minScore,
    severity: form.severity,
    category: form.category,
    issue: form.issue,
    maxExamples: form.maxExamples || undefined,
    examplesDataKey: form.examplesDataKey || undefined,
    conditionField: form.conditionField || undefined,
    highThreshold: form.highThreshold || undefined,
    suggestions: form.suggestions ? form.suggestions.split('\n').filter(s => s.trim()) : undefined,
  };

  addDetailRule(rule);
  return { success: true };
}

/**
 * Create and add a checklist rule from form data.
 */
export function createChecklistRule(form: ChecklistRuleForm): { success: boolean; error?: string } {
  const validation = validateChecklistRule(form);
  if (!validation.valid) {
    return { success: false, error: validation.errors[0] };
  }

  const rule: ChecklistRule = {
    label: form.label,
    type: form.type,
    ...(form.type === 'pattern' ? { patternFlag: form.patternFlag } : {}),
    ...(form.type === 'score' ? {
      scoreMetric: form.scoreMetric,
      comparison: form.comparison,
      value: form.value,
    } : {}),
  };

  addChecklistRule(rule);
  return { success: true };
}

/**
 * Create and add a pattern from form data.
 */
export function createPattern(form: PatternRuleForm): { success: boolean; error?: string } {
  const validation = validatePatternRule(form);
  if (!validation.valid) {
    return { success: false, error: validation.errors[0] };
  }

  const categoryPrefix = form.language === 'en' ? 'EN:' : '';
  const pattern: PatternDef = {
    category: `${categoryPrefix}${form.category}`,
    severity: form.severity,
    points: form.points,
    regex: new RegExp(form.regex),
    issue: form.issue,
    suggestion: form.suggestion,
  };

  // Store as plain object (regex won't serialize, so store the string)
  addPattern({
    category: pattern.category,
    severity: pattern.severity,
    points: pattern.points,
    regex: form.regex,
    issue: pattern.issue,
    suggestion: pattern.suggestion,
  });

  return { success: true };
}

/**
 * Create and add a phrase or connector.
 */
export function createPhrase(form: PhraseForm): { success: boolean; error?: string } {
  const validation = validatePhrase(form);
  if (!validation.valid) {
    return { success: false, error: validation.errors[0] };
  }

  if (form.type === 'phrase') {
    addAiPhrase({ phrase: form.text.trim(), weight: form.weight });
  } else {
    addConnector({ connector: form.text.trim(), weight: form.weight });
  }

  return { success: true };
}

/* ══════════════════════════════════════════════════════════════════
   Test Pattern — validate regex against sample text
   ══════════════════════════════════════════════════════════════════ */

export interface PatternTestResult {
  matches: string[];
  matchCount: number;
  matchPositions: Array<{ start: number; end: number; text: string }>;
}

/**
 * Test a regex pattern against sample text.
 */
export function testPattern(regex: string, text: string): PatternTestResult {
  const matches: string[] = [];
  const matchPositions: PatternTestResult['matchPositions'] = [];

  try {
    const re = new RegExp(regex, 'gi');
    let match;
    while ((match = re.exec(text)) !== null) {
      matches.push(match[0]);
      matchPositions.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
      if (matches.length >= 20) break; // Cap to avoid performance issues
    }
  } catch {
    // Invalid regex — return empty results
  }

  return { matches, matchCount: matches.length, matchPositions };
}

/* ══════════════════════════════════════════════════════════════════
   Get Available Metric IDs
   ══════════════════════════════════════════════════════════════════ */

/**
 * Get all metric IDs with labels for dropdowns.
 */
export function getMetricOptions(): Array<{ id: string; label: string }> {
  const metrics = knowledge.allMetrics();
  return Object.values(metrics).map(m => ({ id: m.id, label: m.label }));
}

/**
 * Get severity options.
 */
export function getSeverityOptions(): Array<{ value: 'low' | 'medium' | 'high'; label: string }> {
  return [
    { value: 'low', label: 'Faible' },
    { value: 'medium', label: 'Moyen' },
    { value: 'high', label: 'Élevé' },
  ];
}

/* ── Re-export remove functions for UI ──────────────────────────── */

export { removeDetailRule, removeChecklistRule, removeAddedPattern, removeAddedPhrase, removeAddedConnector };