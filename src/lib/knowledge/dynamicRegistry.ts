/**
 * Dynamic LIC Registry — Mutable overlay on the static knowledge core.
 *
 * The static LIC (`registry.ts`) remains the source of truth for defaults.
 * This module provides a mutable overlay stored in localStorage that can:
 * - Override metric weights, thresholds, params
 * - Add/remove detail rules and checklist rules
 * - Add/remove AI patterns and phrases
 * - Override humanization config
 * - Reset everything to defaults
 *
 * All changes are persisted to localStorage under 'unrobot-lic-overlay'.
 */
// @ts-nocheck

// 


import type { OverlayEntry, OverlayOp, LicOverlay } from './lke-types';
import { METRIC_CONFIGS } from './metrics';
import { DETAIL_RULES, CHECKLIST_RULES, GLOBAL_CONFIG, FORENSICS_CONFIG } from './evidence';
import { HUMANIZATION_KNOWLEDGE } from './humanization';
import { AI_PHRASES, WEIGHTED_CONNECTORS } from './phrases';
import { FR_PATTERNS, EN_PATTERNS } from './patterns-fr';
import { EN_PATTERNS as EN_PAT } from './patterns-en';

const OVERLAY_STORAGE_KEY = 'unrobot-lic-overlay';

/* ── Storage ───────────────────────────────────────────────────── */

function loadOverlay(): LicOverlay {
  try {
    const raw = localStorage.getItem(OVERLAY_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return createEmptyOverlay();
}

function saveOverlay(overlay: LicOverlay): void {
  overlay.updatedAt = new Date().toISOString();
  localStorage.setItem(OVERLAY_STORAGE_KEY, JSON.stringify(overlay));
}

function createEmptyOverlay(): LicOverlay {
  return {
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    entries: [],
  };
}

/* ── Overlay Application ───────────────────────────────────────── */

/**
 * Apply metric overlays to the static METRIC_CONFIGS.
 * Returns a deep-cloned, overridden copy.
 */
export function getOverriddenMetrics(): Record<string, unknown> {
  const overlay = loadOverlay();
  const base: Record<string, unknown> = JSON.parse(JSON.stringify(METRIC_CONFIGS));

  for (const entry of overlay.entries) {
    if (entry.op === 'remove' && entry.path.startsWith('metrics.')) {
      const metricId = entry.path.replace('metrics.', '').split('.')[0];
      delete base[metricId];
    }
  }

  for (const entry of overlay.entries) {
    if (entry.op === 'set' && entry.path.startsWith('metrics.')) {
      const parts = entry.path.replace('metrics.', '').split('.');
      const metricId = parts[0];
      const field = parts.slice(1).join('.');

      if (field && base[metricId] && typeof base[metricId] === 'object') {
        const metric = base[metricId] as Record<string, unknown>;
        if (parts.length === 2) {
          // Direct field: metrics.burstiness.weight
          metric[field] = entry.value;
        } else if (parts.length === 3) {
          // Nested field: metrics.structure.thresholds.paraCVLow
          const container = metric[parts[1]] as Record<string, unknown> | undefined;
          if (container && typeof container === 'object') {
            container[parts[2]] = entry.value;
          }
        }
      }
    }
  }

  return base;
}

/**
 * Apply rule overlays to static DETAIL_RULES.
 * Returns filtered/amended list.
 */
export function getOverriddenDetailRules(): unknown[] {
  const overlay = loadOverlay();
  let rules: unknown[] = [...DETAIL_RULES];

  // Process 'remove' entries first
  for (const entry of overlay.entries) {
    if (entry.op === 'remove' && entry.path.startsWith('detailRules.')) {
      const idxStr = entry.path.replace('detailRules.', '');
      const idx = parseInt(idxStr, 10);
      if (!isNaN(idx) && idx >= 0 && idx < rules.length) {
        rules = rules.filter((_, i) => i !== idx);
      }
    }
  }

  // Process 'set' entries (additions indexed beyond current length)
  const additions: unknown[] = [];
  for (const entry of overlay.entries) {
    if (entry.op === 'set' && entry.path.startsWith('detailRules.') && entry.value) {
      additions.push(entry.value);
    }
  }

  return [...rules, ...additions];
}

/**
 * Apply rule overlays to static CHECKLIST_RULES.
 */
export function getOverriddenChecklistRules(): unknown[] {
  const overlay = loadOverlay();
  let rules: unknown[] = [...CHECKLIST_RULES];

  for (const entry of overlay.entries) {
    if (entry.op === 'remove' && entry.path.startsWith('checklistRules.')) {
      const idx = parseInt(entry.path.replace('checklistRules.', ''), 10);
      if (!isNaN(idx) && idx >= 0 && idx < rules.length) {
        rules = rules.filter((_, i) => i !== idx);
      }
    }
  }

  const additions: unknown[] = [];
  for (const entry of overlay.entries) {
    if (entry.op === 'set' && entry.path.startsWith('checklistRules.') && entry.value) {
      additions.push(entry.value);
    }
  }

  return [...rules, ...additions];
}

/* ── Write Operations ──────────────────────────────────────────── */

/**
 * Record an overlay entry and persist.
 */
function applyOverlayEntry(op: OverlayOp, path: string, value?: unknown, originalValue?: unknown): void {
  const overlay = loadOverlay();
  const entry: OverlayEntry = {
    op,
    path,
    value,
    originalValue,
    timestamp: new Date().toISOString(),
  };
  overlay.entries.push(entry);
  saveOverlay(overlay);
}

/**
 * Set a metric field (weight, multiplier, threshold, param).
 */
export function setMetricField(metricId: string, field: string, value: number): void {
  const path = `metrics.${metricId}.${field}`;
  applyOverlayEntry('set', path, value);
}

/**
 * Remove a metric by ID.
 */
export function removeMetric(metricId: string): void {
  applyOverlayEntry('remove', `metrics.${metricId}`);
}

/**
 * Add a detail rule.
 */
export function addDetailRule(rule: unknown): void {
  const rules = getOverriddenDetailRules();
  const path = `detailRules.${rules.length}`;
  applyOverlayEntry('set', path, rule);
}

/**
 * Remove a detail rule by index.
 */
export function removeDetailRule(index: number): void {
  applyOverlayEntry('remove', `detailRules.${index}`);
}

/**
 * Update a detail rule by index.
 */
export function updateDetailRule(index: number, rule: unknown): void {
  applyOverlayEntry('set', `detailRules.${index}`, rule);
}

/**
 * Add a checklist rule.
 */
export function addChecklistRule(rule: unknown): void {
  const rules = getOverriddenChecklistRules();
  applyOverlayEntry('set', `checklistRules.${rules.length}`, rule);
}

/**
 * Remove a checklist rule by index.
 */
export function removeChecklistRule(index: number): void {
  applyOverlayEntry('remove', `checklistRules.${index}`);
}

/**
 * Add an AI pattern.
 */
export function addPattern(pattern: unknown): void {
  const overlay = loadOverlay();
  const currentAdded = overlay.entries.filter(e => e.path.startsWith('patterns.added.'));
  const path = `patterns.added.${currentAdded.length}`;
  applyOverlayEntry('set', path, pattern);
}

/**
 * Remove an AI pattern by index (from added patterns).
 */
export function removeAddedPattern(index: number): void {
  applyOverlayEntry('remove', `patterns.added.${index}`);
}

/**
 * Add an AI phrase.
 */
export function addAiPhrase(phrase: { phrase: string; weight: number }): void {
  const overlay = loadOverlay();
  const currentAdded = overlay.entries.filter(e => e.path.startsWith('phrases.added.'));
  applyOverlayEntry('set', `phrases.added.${currentAdded.length}`, phrase);
}

/**
 * Remove an added AI phrase by index.
 */
export function removeAddedPhrase(index: number): void {
  applyOverlayEntry('remove', `phrases.added.${index}`);
}

/**
 * Add a weighted connector.
 */
export function addConnector(connector: { connector: string; weight: number }): void {
  const overlay = loadOverlay();
  const currentAdded = overlay.entries.filter(e => e.path.startsWith('connectors.added.'));
  applyOverlayEntry('set', `connectors.added.${currentAdded.length}`, connector);
}

/**
 * Remove an added connector by index.
 */
export function removeAddedConnector(index: number): void {
  applyOverlayEntry('remove', `connectors.added.${index}`);
}

/* ── Reset / Export ────────────────────────────────────────────── */

/**
 * Reset all overlays — restore static LIC defaults.
 */
export function resetOverlay(): void {
  localStorage.removeItem(OVERLAY_STORAGE_KEY);
}

/**
 * Get the raw overlay for inspection.
 */
export function getOverlay(): LicOverlay {
  return loadOverlay();
}

/**
 * Check if any overlays are active.
 */
export function hasOverlay(): boolean {
  return loadOverlay().entries.length > 0;
}

/**
 * Get count of active overlay entries.
 */
export function getOverlayCount(): number {
  return loadOverlay().entries.length;
}

/**
 * Export the current overlay as JSON.
 */
export function exportOverlay(): string {
  return JSON.stringify(loadOverlay(), null, 2);
}

/**
 * Import an overlay from JSON string.
 */
export function importOverlay(json: string): { success: boolean; error?: string } {
  try {
    const data = JSON.parse(json) as LicOverlay;
    if (!data.version || !Array.isArray(data.entries)) {
      return { success: false, error: 'Format d\'overlay invalide' };
    }
    saveOverlay(data);
    return { success: true };
  } catch {
    return { success: false, error: 'JSON invalide' };
  }
}

/**
 * Apply a marketplace pack's data to the overlay.
 */
export function applyPackData(data: Record<string, unknown>): number {
  let applied = 0;

  if (data.metrics && typeof data.metrics === 'object') {
    for (const [metricId, metricData] of Object.entries(data.metrics as Record<string, Record<string, unknown>>)) {
      if (metricData && typeof metricData === 'object') {
        for (const [field, value] of Object.entries(metricData)) {
          if (typeof value === 'number') {
            setMetricField(metricId, field, value);
            applied++;
          } else if (typeof value === 'object' && value !== null) {
            // Nested (thresholds, params)
            for (const [k, v] of Object.entries(value as Record<string, number>)) {
              if (typeof v === 'number') {
                setMetricField(metricId, `${field}.${k}`, v);
                applied++;
              }
            }
          }
        }
      }
    }
  }

  if (Array.isArray(data.detailRules)) {
    for (const rule of data.detailRules) {
      addDetailRule(rule);
      applied++;
    }
  }

  if (Array.isArray(data.checklistRules)) {
    for (const rule of data.checklistRules) {
      addChecklistRule(rule);
      applied++;
    }
  }

  if (Array.isArray(data.patterns)) {
    for (const pattern of data.patterns) {
      addPattern(pattern);
      applied++;
    }
  }

  if (Array.isArray(data.aiPhrases)) {
    for (const phrase of data.aiPhrases as { phrase: string; weight: number }[]) {
      addAiPhrase(phrase);
      applied++;
    }
  }

  if (Array.isArray(data.connectors)) {
    for (const conn of data.connectors as { connector: string; weight: number }[]) {
      addConnector(conn);
      applied++;
    }
  }

  return applied;
}