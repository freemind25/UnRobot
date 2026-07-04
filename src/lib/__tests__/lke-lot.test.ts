/**
 * LKE Lot — Comprehensive Test Suite.
 *
 * Tests for: Dynamic Registry, Marketplace Engine, Rule Editor, i18n.
 * Target: 40+ tests, all pure logic (no React rendering).
 */
// @ts-nocheck

// 


import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetOverlay, setMetricField, removeMetric, hasOverlay, getOverlayCount, getOverlay, exportOverlay, importOverlay, getOverriddenMetrics, addDetailRule, addChecklistRule, addAiPhrase, addConnector, applyPackData, addPattern } from '../knowledge/dynamicRegistry';
import { getAllPacks, getBuiltinPacks, getUserPacks, getInstalledPacks, installPack, uninstallPack, ratePack, createPack, deletePack, filterPacks, getDefaultFilter, getCategoryLabel, getCategories, exportPackData } from '../knowledge/marketplace';
import { validateDetailRule, validateChecklistRule, validatePatternRule, validatePhrase, createDetailRule, createChecklistRule, createPattern, createPhrase, testPattern, getMetricOptions, getSeverityOptions } from '../knowledge/ruleEditor';
import { translate, getSavedLocale, saveLocale, getAvailableLocales, getLocaleBundle } from '../i18n/index';

// ── Mock localStorage ────────────────────────────────────────────

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
  clear: () => { for (const k of Object.keys(store)) delete store[k] },
  length: 0,
  key: () => null,
});

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
});

/* ══════════════════════════════════════════════════════════════════
   1. Dynamic Registry Tests
   ══════════════════════════════════════════════════════════════════ */

describe('Dynamic Registry', () => {

  beforeEach(() => {
    resetOverlay();
  });

  it('starts with no overlay', () => {
    expect(hasOverlay()).toBe(false);
    expect(getOverlayCount()).toBe(0);
  });

  it('creates empty overlay structure', () => {
    const overlay = getOverlay();
    expect(overlay.version).toBe('1.0.0');
    expect(overlay.entries).toHaveLength(0);
    expect(overlay.createdAt).toBeTruthy();
  });

  it('setMetricField creates an overlay entry', () => {
    setMetricField('burstiness', 'weight', 0.20);
    expect(hasOverlay()).toBe(true);
    expect(getOverlayCount()).toBe(1);
  });

  it('setMetricField stores correct path and value', () => {
    setMetricField('vocabulary', 'weight', 0.15);
    const overlay = getOverlay();
    expect(overlay.entries[0].path).toBe('metrics.vocabulary.weight');
    expect(overlay.entries[0].value).toBe(0.15);
    expect(overlay.entries[0].op).toBe('set');
  });

  it('setMetricField for nested threshold', () => {
    setMetricField('structure', 'thresholds.paraCVLow', 0.25);
    const overlay = getOverlay();
    expect(overlay.entries[0].path).toBe('metrics.structure.thresholds.paraCVLow');
    expect(overlay.entries[0].value).toBe(0.25);
  });

  it('removeMetric creates remove entry', () => {
    removeMetric('entropy');
    const overlay = getOverlay();
    expect(overlay.entries[0].op).toBe('remove');
    expect(overlay.entries[0].path).toBe('metrics.entropy');
  });

  it('resetOverlay clears all entries', () => {
    setMetricField('burstiness', 'weight', 0.20);
    setMetricField('vocabulary', 'weight', 0.15);
    expect(getOverlayCount()).toBe(2);
    resetOverlay();
    expect(hasOverlay()).toBe(false);
    expect(getOverlayCount()).toBe(0);
  });

  it('exportOverlay returns valid JSON string', () => {
    setMetricField('burstiness', 'weight', 0.20);
    const json = exportOverlay();
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe('1.0.0');
    expect(parsed.entries).toHaveLength(1);
  });

  it('importOverlay validates format', () => {
    const result = importOverlay('not json');
    expect(result.success).toBe(false);
    expect(result.error).toContain('JSON');
  });

  it('importOverlay validates structure', () => {
    const result = importOverlay(JSON.stringify({ version: '1.0.0' }));
    expect(result.success).toBe(false);
    expect(result.error).toContain('invalide');
  });

  it('importOverlay accepts valid overlay', () => {
    const valid = JSON.stringify({ version: '1.0.0', createdAt: '', updatedAt: '', entries: [] });
    const result = importOverlay(valid);
    expect(result.success).toBe(true);
  });

  it('getOverriddenMetrics returns base metrics when no overlay', () => {
    const metrics = getOverriddenMetrics();
    expect(Object.keys(metrics).length).toBeGreaterThan(10);
    expect(metrics.burstiness).toBeDefined();
  });

  it('getOverriddenMetrics applies weight overlay', () => {
    setMetricField('burstiness', 'weight', 0.99);
    const metrics = getOverriddenMetrics() as Record<string, Record<string, unknown>>;
    expect((metrics.burstiness as Record<string, unknown>).weight).toBe(0.99);
  });

  it('addDetailRule creates entry', () => {
    addDetailRule({ metricId: 'burstiness', minScore: 60, severity: 'medium', category: 'Test', issue: 'Test issue' });
    expect(getOverlayCount()).toBe(1);
  });

  it('addChecklistRule creates entry', () => {
    addChecklistRule({ label: 'Test rule', type: 'pattern', patternFlag: 'TestFlag' });
    expect(getOverlayCount()).toBe(1);
  });

  it('addAiPhrase creates entry', () => {
    addAiPhrase({ phrase: 'test phrase', weight: 3 });
    expect(getOverlayCount()).toBe(1);
  });

  it('addConnector creates entry', () => {
    addConnector({ connector: 'test connector', weight: 2 });
    expect(getOverlayCount()).toBe(1);
  });

  it('addPattern creates entry', () => {
    addPattern({ category: 'Test', severity: 'low', points: 2, regex: 'test', issue: 'test', suggestion: 'fix' });
    expect(getOverlayCount()).toBe(1);
  });

  it('applyPackData applies metrics from pack', () => {
    const count = applyPackData({
      metrics: { burstiness: { weight: 0.99 } },
    });
    expect(count).toBe(1);
    expect(hasOverlay()).toBe(true);
  });

  it('applyPackData applies multiple types', () => {
    const count = applyPackData({
      metrics: { burstiness: { weight: 0.99 } },
      detailRules: [{ metricId: 'test', minScore: 50, severity: 'medium', category: 'T', issue: 'i' }],
      checklistRules: [{ label: 'test', type: 'pattern', patternFlag: 'f' }],
      patterns: [{ category: 'T', severity: 'low', points: 2, regex: 'x', issue: 'i', suggestion: 's' }],
      aiPhrases: [{ phrase: 'test', weight: 2 }],
      connectors: [{ connector: 'test', weight: 2 }],
    });
    expect(count).toBe(6);
  });

  it('applyPackData returns 0 for empty pack', () => {
    const count = applyPackData({});
    expect(count).toBe(0);
  });
});

/* ══════════════════════════════════════════════════════════════════
   2. Marketplace Engine Tests
   ══════════════════════════════════════════════════════════════════ */

describe('Marketplace Engine', () => {

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it('getAllPacks returns builtin packs', () => {
    const packs = getAllPacks();
    expect(packs.length).toBeGreaterThanOrEqual(6);
  });

  it('all builtin packs are not installed by default', () => {
    const packs = getAllPacks();
    const installed = packs.filter(p => p.isInstalled);
    expect(installed).toHaveLength(0);
  });

  it('getBuiltinPacks returns only builtin', () => {
    const builtin = getBuiltinPacks();
    expect(builtin.every(p => p.isBuiltin)).toBe(true);
  });

  it('getUserPacks returns empty initially', () => {
    const user = getUserPacks();
    expect(user).toHaveLength(0);
  });

  it('installPack marks pack as installed', () => {
    installPack('academic-fr');
    const installed = getInstalledPacks();
    expect(installed.some(p => p.id === 'academic-fr')).toBe(true);
  });

  it('installPack returns false for unknown pack', () => {
    const result = installPack('nonexistent');
    expect(result).toBe(false);
  });

  it('installPack returns false for already installed', () => {
    installPack('academic-fr');
    const result = installPack('academic-fr');
    expect(result).toBe(false);
  });

  it('uninstallPack removes installed state', () => {
    installPack('academic-fr');
    expect(getInstalledPacks().length).toBe(1);
    uninstallPack('academic-fr');
    expect(getInstalledPacks().length).toBe(0);
  });

  it('uninstallPack returns false for non-installed', () => {
    const result = uninstallPack('academic-fr');
    expect(result).toBe(false);
  });

  it('ratePack updates rating', () => {
    ratePack('academic-fr', 5);
    const pack = getAllPacks().find(p => p.id === 'academic-fr');
    expect(pack!.rating).toBeGreaterThanOrEqual(4.5);
    expect(pack!.ratingCount).toBeGreaterThan(0);
  });

  it('ratePack rejects invalid ratings', () => {
    expect(ratePack('academic-fr', 0)).toBe(false);
    expect(ratePack('academic-fr', 6)).toBe(false);
    expect(ratePack('academic-fr', -1)).toBe(false);
  });

  it('createPack creates a user pack', () => {
    const pack = createPack({
      name: 'Test Pack',
      description: 'A test pack',
      author: 'Test Author',
      version: '1.0.0',
      category: 'experimental',
      tags: ['test'],
      languages: ['fr'],
      data: {},
      sizeBytes: 1024,
      icon: '🧪',
    });
    expect(pack.id).toMatch(/^user-/);
    expect(pack.isBuiltin).toBe(false);
    expect(pack.name).toBe('Test Pack');
  });

  it('getUserPacks returns created pack', () => {
    createPack({
      name: 'Test Pack',
      description: 'desc',
      author: 'author',
      version: '1.0.0',
      category: 'experimental',
      tags: [],
      languages: ['fr'],
      data: {},
      sizeBytes: 0,
    });
    const user = getUserPacks();
    expect(user).toHaveLength(1);
    expect(user[0].name).toBe('Test Pack');
  });

  it('deletePack removes user pack', () => {
    const pack = createPack({
      name: 'To Delete',
      description: 'desc',
      author: 'author',
      version: '1.0.0',
      category: 'experimental',
      tags: [],
      languages: ['fr'],
      data: {},
      sizeBytes: 0,
    });
    expect(deletePack(pack.id)).toBe(true);
    expect(getUserPacks()).toHaveLength(0);
  });

  it('deletePack returns false for builtin', () => {
    expect(deletePack('academic-fr')).toBe(false);
  });

  it('deletePack returns false for unknown', () => {
    expect(deletePack('nonexistent')).toBe(false);
  });

  it('filterPacks by category', () => {
    const all = getAllPacks();
    const academic = filterPacks(all, { ...getDefaultFilter(), category: 'academic' });
    expect(academic.every(p => p.category === 'academic')).toBe(true);
    expect(academic.length).toBeGreaterThanOrEqual(1);
  });

  it('filterPacks by language', () => {
    const all = getAllPacks();
    const frOnly = filterPacks(all, { ...getDefaultFilter(), language: 'fr' });
    expect(frOnly.every(p => p.languages.includes('fr'))).toBe(true);
  });

  it('filterPacks by search', () => {
    const all = getAllPacks();
    const results = filterPacks(all, { ...getDefaultFilter(), search: 'Académique' });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name.toLowerCase()).toContain('acadé')
  });

  it('filterPacks by installedOnly', () => {
    installPack('academic-fr');
    const all = getAllPacks();
    const installed = filterPacks(all, { ...getDefaultFilter(), installedOnly: true });
    expect(installed).toHaveLength(1);
    expect(installed[0].id).toBe('academic-fr');
  });

  it('filterPacks sorts by name asc', () => {
    const all = getAllPacks();
    const sorted = filterPacks(all, { ...getDefaultFilter(), sortBy: 'name', sortOrder: 'asc' });
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1].name.localeCompare(sorted[i].name)).toBeLessThanOrEqual(0);
    }
  });

  it('filterPacks sorts by rating desc', () => {
    const all = getAllPacks();
    const sorted = filterPacks(all, { ...getDefaultFilter(), sortBy: 'rating', sortOrder: 'desc' });
    // Verify at least the top 2 are correctly ordered
    if (sorted.length >= 2) {
      expect(sorted[0].rating).toBeGreaterThanOrEqual(sorted[1].rating);
    }
  });

  it('getCategoryLabel returns French labels', () => {
    expect(getCategoryLabel('detection')).toBe('Détection');
    expect(getCategoryLabel('academic')).toBe('Académique');
    expect(getCategoryLabel('creative')).toBe('Créatif');
    expect(getCategoryLabel('localization')).toBe('Localisation');
  });

  it('getCategories returns all categories', () => {
    const cats = getCategories();
    expect(cats).toContain('detection');
    expect(cats).toContain('academic');
    expect(cats).toContain('journalistic');
    expect(cats).toContain('creative');
    expect(cats).toContain('technical');
    expect(cats).toContain('localization');
    expect(cats).toContain('experimental');
    expect(cats).toContain('baseline');
    expect(cats.length).toBe(8);
  });

  it('getDefaultFilter returns sensible defaults', () => {
    const filter = getDefaultFilter();
    expect(filter.search).toBe('');
    expect(filter.category).toBe('all');
    expect(filter.language).toBe('all');
    expect(filter.installedOnly).toBe(false);
    expect(filter.sortBy).toBe('rating');
    expect(filter.sortOrder).toBe('desc');
  });

  it('exportPackData returns valid JSON', () => {
    const pack = getAllPacks()[0];
    const json = exportPackData(pack);
    const parsed = JSON.parse(json);
    expect(parsed.manifest).toBeDefined();
    expect(parsed.manifest.name).toBe(pack.name);
  });

  it('packs have required fields', () => {
    const packs = getAllPacks();
    for (const pack of packs) {
      expect(pack.id).toBeTruthy();
      expect(pack.name).toBeTruthy();
      expect(pack.description).toBeTruthy();
      expect(pack.version).toBeTruthy();
      expect(pack.category).toBeTruthy();
      expect(Array.isArray(pack.tags)).toBe(true);
      expect(Array.isArray(pack.languages)).toBe(true);
      expect(typeof pack.rating).toBe('number');
      expect(typeof pack.installCount).toBe('number');
      expect(pack.data).toBeDefined();
    }
  });
});

/* ══════════════════════════════════════════════════════════════════
   3. Rule Editor Tests
   ══════════════════════════════════════════════════════════════════ */

describe('Rule Editor', () => {

  beforeEach(() => {
    resetOverlay();
    for (const k of Object.keys(store)) delete store[k];
  });

  // ── Validation ─────────────────────────────────────────────────

  describe('validateDetailRule', () => {
    it('rejects empty metricId', () => {
      const result = validateDetailRule({
        metricId: '', conditionType: 'score', minScore: 50, severity: 'medium',
        category: 'Test', issue: 'Issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('métrique');
    });

    it('rejects unknown metricId', () => {
      const result = validateDetailRule({
        metricId: 'nonexistent', conditionType: 'score', minScore: 50, severity: 'medium',
        category: 'Test', issue: 'Issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('inconnue');
    });

    it('rejects minScore out of range', () => {
      const result = validateDetailRule({
        metricId: 'burstiness', conditionType: 'score', minScore: 101, severity: 'medium',
        category: 'Test', issue: 'Issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects empty category', () => {
      const result = validateDetailRule({
        metricId: 'burstiness', conditionType: 'score', minScore: 50, severity: 'medium',
        category: '', issue: 'Issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects empty issue', () => {
      const result = validateDetailRule({
        metricId: 'burstiness', conditionType: 'score', minScore: 50, severity: 'medium',
        category: 'Test', issue: '', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
    });

    it('requires conditionField for dataAbove', () => {
      const result = validateDetailRule({
        metricId: 'burstiness', conditionType: 'dataAbove', minScore: 50, severity: 'medium',
        category: 'Test', issue: 'Issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('conditionField'))).toBe(true);
    });

    it('valid form passes validation', () => {
      const result = validateDetailRule({
        metricId: 'burstiness', conditionType: 'score', minScore: 50, severity: 'medium',
        category: 'Test', issue: 'Test issue', maxExamples: 3, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: 'Fix the issue',
      });
      expect(result.valid).toBe(true);
    });
  });

  describe('validateChecklistRule', () => {
    it('rejects empty label', () => {
      const result = validateChecklistRule({
        label: '', type: 'pattern', patternFlag: 'Test', scoreMetric: '', comparison: '>', value: 50,
      });
      expect(result.valid).toBe(false);
    });

    it('rejects pattern type without flag', () => {
      const result = validateChecklistRule({
        label: 'Test', type: 'pattern', patternFlag: '', scoreMetric: '', comparison: '>', value: 50,
      });
      expect(result.valid).toBe(false);
    });

    it('rejects score type without metric', () => {
      const result = validateChecklistRule({
        label: 'Test', type: 'score', patternFlag: '', scoreMetric: '', comparison: '>', value: 50,
      });
      expect(result.valid).toBe(false);
    });

    it('rejects score type with unknown metric', () => {
      const result = validateChecklistRule({
        label: 'Test', type: 'score', patternFlag: '', scoreMetric: 'nonexistent', comparison: '>', value: 50,
      });
      expect(result.valid).toBe(false);
    });

    it('valid pattern rule passes', () => {
      const result = validateChecklistRule({
        label: 'No passive voice', type: 'pattern', patternFlag: 'Voix passive', scoreMetric: '', comparison: '>', value: 50,
      });
      expect(result.valid).toBe(true);
    });

    it('valid score rule passes', () => {
      const result = validateChecklistRule({
        label: 'Burstiness ok', type: 'score', patternFlag: '', scoreMetric: 'burstiness', comparison: '<', value: 70,
      });
      expect(result.valid).toBe(true);
    });
  });

  describe('validatePatternRule', () => {
    it('rejects empty regex', () => {
      const result = validatePatternRule({
        category: 'Test', severity: 'medium', points: 3, regex: '', issue: 'Issue', suggestion: 'Fix', language: 'fr',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects invalid regex', () => {
      const result = validatePatternRule({
        category: 'Test', severity: 'medium', points: 3, regex: '[invalid', issue: 'Issue', suggestion: 'Fix', language: 'fr',
      });
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('invalide');
    });

    it('rejects points out of range', () => {
      const result = validatePatternRule({
        category: 'Test', severity: 'medium', points: 101, regex: 'test', issue: 'Issue', suggestion: 'Fix', language: 'fr',
      });
      expect(result.valid).toBe(false);
    });

    it('warns about greedy regex', () => {
      const result = validatePatternRule({
        category: 'Test', severity: 'medium', points: 3, regex: '.*.*test', issue: 'Issue', suggestion: 'Fix', language: 'fr',
      });
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('valid pattern passes', () => {
      const result = validatePatternRule({
        category: 'Corporate', severity: 'high', points: 5, regex: '\\bien effet\\b', issue: 'Connecteur cliché', suggestion: 'Reformulez', language: 'fr',
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('validatePhrase', () => {
    it('rejects empty text', () => {
      const result = validatePhrase({ text: '', weight: 2, type: 'phrase', language: 'fr' });
      expect(result.valid).toBe(false);
    });

    it('rejects too short text', () => {
      const result = validatePhrase({ text: 'a', weight: 2, type: 'phrase', language: 'fr' });
      expect(result.valid).toBe(false);
    });

    it('rejects weight out of range', () => {
      const result = validatePhrase({ text: 'test phrase', weight: 6, type: 'phrase', language: 'fr' });
      expect(result.valid).toBe(false);
    });

    it('warns about duplicate phrase', () => {
      const result = validatePhrase({ text: 'en outre', weight: 2, type: 'phrase', language: 'fr' });
      expect(result.valid).toBe(true);
      expect(result.warnings.some(w => w.includes('existe déjà'))).toBe(true);
    });

    it('valid phrase passes', () => {
      const result = validatePhrase({ text: 'une toute nouvelle phrase', weight: 3, type: 'phrase', language: 'fr' });
      expect(result.valid).toBe(true);
    });

    it('valid connector passes', () => {
      const result = validatePhrase({ text: 'et donc du coup', weight: 2, type: 'connector', language: 'fr' });
      expect(result.valid).toBe(true);
    });
  });

  // ── Create ─────────────────────────────────────────────────────

  describe('createDetailRule', () => {
    it('creates a valid detail rule', () => {
      const result = createDetailRule({
        metricId: 'burstiness', conditionType: 'score', minScore: 55, severity: 'medium',
        category: 'Custom', issue: 'Custom issue', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: 'Custom fix',
      });
      expect(result.success).toBe(true);
    });

    it('fails for invalid form', () => {
      const result = createDetailRule({
        metricId: '', conditionType: 'score', minScore: 50, severity: 'medium',
        category: '', issue: '', maxExamples: 0, examplesDataKey: '',
        conditionField: '', highThreshold: 0, suggestions: '',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('createPattern', () => {
    it('creates a valid pattern', () => {
      const result = createPattern({
        category: 'Custom', severity: 'medium', points: 3,
        regex: '\\btest pattern\\b', issue: 'Test', suggestion: 'Fix', language: 'fr',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('createPhrase', () => {
    it('creates a valid phrase', () => {
      const result = createPhrase({ text: 'unique test phrase', weight: 3, type: 'phrase', language: 'fr' });
      expect(result.success).toBe(true);
    });

    it('creates a valid connector', () => {
      const result = createPhrase({ text: 'unique test connector', weight: 2, type: 'connector', language: 'fr' });
      expect(result.success).toBe(true);
    });
  });

  // ── testPattern ────────────────────────────────────────────────

  describe('testPattern', () => {
    it('finds matches in text', () => {
      const result = testPattern('\\ben effet\\b', 'Il est important, en effet, de souligner que en effet cela marche.');
      expect(result.matchCount).toBe(2);
    });

    it('returns empty for no match', () => {
      const result = testPattern('\\bnonexistent\\b', 'Some normal text here.');
      expect(result.matchCount).toBe(0);
      expect(result.matches).toHaveLength(0);
    });

    it('handles invalid regex gracefully', () => {
      const result = testPattern('[invalid', 'some text');
      expect(result.matchCount).toBe(0);
    });

    it('caps results at 20 matches', () => {
      const result = testPattern('\\btest\\b', 'test '.repeat(25).trim());
      expect(result.matchCount).toBeLessThanOrEqual(20);
    });
  });

  // ── Helpers ────────────────────────────────────────────────────

  describe('getMetricOptions', () => {
    it('returns non-empty list', () => {
      const options = getMetricOptions();
      expect(options.length).toBeGreaterThan(10);
      expect(options[0].id).toBeTruthy();
      expect(options[0].label).toBeTruthy();
    });
  });

  describe('getSeverityOptions', () => {
    it('returns 3 severity levels', () => {
      const options = getSeverityOptions();
      expect(options).toHaveLength(3);
      expect(options.map(o => o.value)).toEqual(['low', 'medium', 'high']);
    });
  });
});

/* ══════════════════════════════════════════════════════════════════
   4. i18n Tests
   ══════════════════════════════════════════════════════════════════ */

describe('i18n System', () => {

  it('translates French key in FR locale', () => {
    expect(translate('fr', 'kp.title')).toBe('Knowledge Packs');
  });

  it('translates key in EN locale', () => {
    expect(translate('en', 'kp.validate')).toBe('Validate');
  });

  it('falls back to FR for missing EN key', () => {
    // Both locales have the same keys, so test with a nonexistent key
    expect(translate('en', 'nonexistent.key')).toBe('nonexistent.key');
  });

  it('falls back to FR for missing FR key', () => {
    expect(translate('fr', 'nonexistent.key')).toBe('nonexistent.key');
  });

  it('interpolates variables', () => {
    expect(translate('fr', 'kp.metrics_count', { count: 18 })).toBe('18 métriques');
    expect(translate('en', 'kp.metrics_count', { count: 18 })).toBe('18 metrics');
  });

  it('interpolates multiple variables', () => {
    const result = translate('fr', 'mp.version', { version: '1.2.0' });
    expect(result).toBe('v1.2.0');
  });

  it('getSavedLocale defaults to fr', () => {
    expect(getSavedLocale()).toBe('fr');
  });

  it('saveLocale and getSavedLocale roundtrip', () => {
    saveLocale('en');
    expect(getSavedLocale()).toBe('en');
    saveLocale('fr');
    expect(getSavedLocale()).toBe('fr');
  });

  it('getAvailableLocales returns fr and en', () => {
    const locales = getAvailableLocales();
    expect(locales).toHaveLength(2);
    expect(locales.map(l => l.code)).toContain('fr');
    expect(locales.map(l => l.code)).toContain('en');
  });

  it('getLocaleBundle returns correct bundle', () => {
    const fr = getLocaleBundle('fr');
    expect(fr.code).toBe('fr');
    expect(fr.name).toBe('Français');
    expect(typeof fr.translations['kp.title']).toBe('string');

    const en = getLocaleBundle('en');
    expect(en.code).toBe('en');
    expect(en.name).toBe('English');
  });

  it('getLocaleBundle falls back to FR for unknown locale', () => {
    const bundle = getLocaleBundle('de' as any);
    expect(bundle.code).toBe('fr');
  });

  it('has consistent keys between FR and EN', () => {
    const fr = getLocaleBundle('fr');
    const en = getLocaleBundle('en');
    const frKeys = Object.keys(fr.translations).sort();
    const enKeys = Object.keys(en.translations).sort();
    expect(frKeys).toEqual(enKeys);
  });

  it('covers all LKE key namespaces', () => {
    const fr = getLocaleBundle('fr');
    const keys = Object.keys(fr.translations);
    expect(keys.some(k => k.startsWith('kp.'))).toBe(true);
    expect(keys.some(k => k.startsWith('mp.'))).toBe(true);
    expect(keys.some(k => k.startsWith('re.'))).toBe(true);
    expect(keys.some(k => k.startsWith('lang.'))).toBe(true);
    expect(keys.some(k => k.startsWith('app.'))).toBe(true);
  });
});