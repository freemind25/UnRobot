/**
 * Lightweight i18n System — 100% local, no external dependencies.
 *
 * Uses a React context + hook pattern for locale switching.
 * Stores preference in localStorage.
 * Falls back to French for missing keys.
 */
// @ts-nocheck

// 


import type { Locale, TranslationMap, UseTranslationReturn, LocaleBundle } from '../knowledge/lke-types';

const LOCALE_STORAGE_KEY = 'unrobot-locale';

/* ══════════════════════════════════════════════════════════════════
   French Locale (default / primary)
   ══════════════════════════════════════════════════════════════════ */

const FR_TRANSLATIONS: TranslationMap = {
  // ── App shell ───────────────────────────────────────────────────
  'app.title': 'UnRobot',
  'app.subtitle': 'Intelligence Linguistique Personnelle',
  'app.analyse': 'Analyse',
  'app.intelligence': 'Intelligence',
  'app.forensics': 'Forensique',
  'app.labs': 'Laboratoires',
  'app.innovation': 'Innovation',
  'app.knowledge': 'Knowledge Packs',

  // ── Knowledge Packs page ────────────────────────────────────────
  'kp.title': 'Knowledge Packs',
  'kp.subtitle': 'Configurez les métriques, seuils et paramètres du moteur de détection IA.',
  'kp.metrics': 'Métriques',
  'kp.global': 'Global',
  'kp.humanization': 'Humanisation',
  'kp.patterns': 'Patterns',
  'kp.marketplace': 'Marketplace',
  'kp.editor': 'Éditeur',
  'kp.validate': 'Valider',
  'kp.export': 'Exporter',
  'kp.import': 'Importer',
  'kp.copy': 'Copier',
  'kp.reset': 'Réinitialiser',
  'kp.metrics_count': '{count} métriques',
  'kp.composites': '{count} composites',
  'kp.total_weight': 'Poids total : {weight}',
  'kp.unsaved': '● Modifications non sauvegardées',
  'kp.validation_ok': 'Validation réussie — aucune erreur ni avertissement',
  'kp.validation_warnings': '{count} avertissement(s) détecté(s)',
  'kp.validation_errors': '{count} erreur(s) de validation',
  'kp.all_checks_passed': 'Tous les contrôles sont passés avec succès.',
  'kp.exported': 'Knowledge Pack exporté',
  'kp.imported': 'Knowledge Pack importé ({count} métriques)',
  'kp.reset_done': 'Configuration réinitialisée aux valeurs par défaut',
  'kp.copied': 'Copié dans le presse-papiers',
  'kp.invalid_format': 'Format invalide : le fichier doit contenir un objet "metrics"',

  // ── Marketplace ─────────────────────────────────────────────────
  'mp.title': 'Marketplace',
  'mp.search': 'Rechercher un pack...',
  'mp.all_categories': 'Toutes',
  'mp.all_languages': 'Toutes',
  'mp.installed_only': 'Installés',
  'mp.sort_by': 'Trier par',
  'mp.sort_name': 'Nom',
  'mp.sort_rating': 'Note',
  'mp.sort_installs': 'Installations',
  'mp.sort_updated': 'Dernière MAJ',
  'mp.install': 'Installer',
  'mp.uninstall': 'Désinstaller',
  'mp.installed': 'Installé',
  'mp.pack_installed': 'Pack installé avec succès',
  'mp.pack_uninstalled': 'Pack désinstallé',
  'mp.pack_rated': 'Note enregistrée',
  'mp.create_pack': 'Créer un pack',
  'mp.delete_pack': 'Supprimer',
  'mp.export_pack': 'Exporter',
  'mp.install_count': '{count} installations',
  'mp.no_packs': 'Aucun pack ne correspond à vos critères.',
  'mp.pack_applied': '{count} modifications appliquées',
  'mp.version': 'v{version}',
  'mp.by_author': 'par {author}',

  // ── Rule Editor ─────────────────────────────────────────────────
  're.title': 'Éditeur de Règles',
  're.detail_rules': 'Règles de Détail',
  're.checklist_rules': 'Règles de Checklist',
  're.patterns': 'Patterns IA',
  're.phrases': 'Phrases & Connecteurs',
  're.add_rule': 'Ajouter une règle',
  're.add_pattern': 'Ajouter un pattern',
  're.add_phrase': 'Ajouter',
  're.remove': 'Supprimer',
  're.save': 'Enregistrer',
  're.cancel': 'Annuler',
  're.test': 'Tester',
  're.test_sample': 'Texte de test...',
  're.metric': 'Métrique',
  're.condition_type': 'Type de condition',
  're.severity': 'Sévérité',
  're.category': 'Catégorie',
  're.issue': 'Problème',
  're.suggestion': 'Suggestion',
  're.suggestions': 'Suggestions (une par ligne)',
  're.min_score': 'Seuil',
  're.high_threshold': 'Seuil secondaire',
  're.regex': 'Expression régulière',
  're.points': 'Points',
  're.text': 'Texte',
  're.weight': 'Poids',
  're.language': 'Langue',
  're.fr': 'Français',
  're.en': 'Anglais',
  're.validation_ok': 'Règle valide',
  're.validation_error': 'Erreur de validation',
  're.rule_created': 'Règle créée avec succès',
  're.rule_removed': 'Règle supprimée',
  're.no_matches': 'Aucune correspondance',
  're.matches': '{count} correspondance(s) trouvée(s)',
  're.type_score': 'Score',
  're.type_data_above': 'Données au-dessus',
  're.type_data_below': 'Données en-dessous',
  're.type_pattern': 'Pattern',
  're.severity_low': 'Faible',
  're.severity_medium': 'Moyen',
  're.severity_high': 'Élevé',
  're.phrase_type': 'Type',
  're.phrase': 'Phrase IA',
  're.connector': 'Connecteur',

  // ── Language Selector ───────────────────────────────────────────
  'lang.fr': 'Français',
  'lang.en': 'English',
  'lang.select': 'Langue',
};

/* ══════════════════════════════════════════════════════════════════
   English Locale
   ══════════════════════════════════════════════════════════════════ */

const EN_TRANSLATIONS: TranslationMap = {
  // ── App shell ───────────────────────────────────────────────────
  'app.title': 'UnRobot',
  'app.subtitle': 'Personal Linguistic Intelligence',
  'app.analyse': 'Analysis',
  'app.intelligence': 'Intelligence',
  'app.forensics': 'Forensics',
  'app.labs': 'Labs',
  'app.innovation': 'Innovation',
  'app.knowledge': 'Knowledge Packs',

  // ── Knowledge Packs page ────────────────────────────────────────
  'kp.title': 'Knowledge Packs',
  'kp.subtitle': 'Configure metrics, thresholds, and parameters of the AI detection engine.',
  'kp.metrics': 'Metrics',
  'kp.global': 'Global',
  'kp.humanization': 'Humanization',
  'kp.patterns': 'Patterns',
  'kp.marketplace': 'Marketplace',
  'kp.editor': 'Editor',
  'kp.validate': 'Validate',
  'kp.export': 'Export',
  'kp.import': 'Import',
  'kp.copy': 'Copy',
  'kp.reset': 'Reset',
  'kp.metrics_count': '{count} metrics',
  'kp.composites': '{count} composites',
  'kp.total_weight': 'Total weight: {weight}',
  'kp.unsaved': '● Unsaved changes',
  'kp.validation_ok': 'Validation successful — no errors or warnings',
  'kp.validation_warnings': '{count} warning(s) detected',
  'kp.validation_errors': '{count} validation error(s)',
  'kp.all_checks_passed': 'All checks passed successfully.',
  'kp.exported': 'Knowledge Pack exported',
  'kp.imported': 'Knowledge Pack imported ({count} metrics)',
  'kp.reset_done': 'Configuration reset to defaults',
  'kp.copied': 'Copied to clipboard',
  'kp.invalid_format': 'Invalid format: file must contain a "metrics" object',

  // ── Marketplace ─────────────────────────────────────────────────
  'mp.title': 'Marketplace',
  'mp.search': 'Search packs...',
  'mp.all_categories': 'All',
  'mp.all_languages': 'All',
  'mp.installed_only': 'Installed',
  'mp.sort_by': 'Sort by',
  'mp.sort_name': 'Name',
  'mp.sort_rating': 'Rating',
  'mp.sort_installs': 'Installs',
  'mp.sort_updated': 'Last updated',
  'mp.install': 'Install',
  'mp.uninstall': 'Uninstall',
  'mp.installed': 'Installed',
  'mp.pack_installed': 'Pack installed successfully',
  'mp.pack_uninstalled': 'Pack uninstalled',
  'mp.pack_rated': 'Rating saved',
  'mp.create_pack': 'Create pack',
  'mp.delete_pack': 'Delete',
  'mp.export_pack': 'Export',
  'mp.install_count': '{count} installs',
  'mp.no_packs': 'No packs match your criteria.',
  'mp.pack_applied': '{count} modifications applied',
  'mp.version': 'v{version}',
  'mp.by_author': 'par {author}',

  // ── Rule Editor ─────────────────────────────────────────────────
  're.title': 'Rule Editor',
  're.detail_rules': 'Detail Rules',
  're.checklist_rules': 'Checklist Rules',
  're.patterns': 'AI Patterns',
  're.phrases': 'Phrases & Connectors',
  're.add_rule': 'Add rule',
  're.add_pattern': 'Add pattern',
  're.add_phrase': 'Add',
  're.remove': 'Remove',
  're.save': 'Save',
  're.cancel': 'Cancel',
  're.test': 'Test',
  're.test_sample': 'Test text...',
  're.metric': 'Metric',
  're.condition_type': 'Condition type',
  're.severity': 'Severity',
  're.category': 'Category',
  're.issue': 'Issue',
  're.suggestion': 'Suggestion',
  're.suggestions': 'Suggestions (one per line)',
  're.min_score': 'Threshold',
  're.high_threshold': 'Secondary threshold',
  're.regex': 'Regular expression',
  're.points': 'Points',
  're.text': 'Text',
  're.weight': 'Weight',
  're.language': 'Language',
  're.fr': 'French',
  're.en': 'English',
  're.validation_ok': 'Valid rule',
  're.validation_error': 'Validation error',
  're.rule_created': 'Rule created successfully',
  're.rule_removed': 'Rule removed',
  're.no_matches': 'No matches',
  're.matches': '{count} match(es) found',
  're.type_score': 'Score',
  're.type_data_above': 'Data above',
  're.type_data_below': 'Data below',
  're.type_pattern': 'Pattern',
  're.severity_low': 'Low',
  're.severity_medium': 'Medium',
  're.severity_high': 'High',
  're.phrase_type': 'Type',
  're.phrase': 'AI Phrase',
  're.connector': 'Connector',

  // ── Language Selector ───────────────────────────────────────────
  'lang.fr': 'Français',
  'lang.en': 'English',
  'lang.select': 'Language',
};

/* ══════════════════════════════════════════════════════════════════
   Locale Bundles
   ══════════════════════════════════════════════════════════════════ */

export const LOCALE_BUNDLES: Record<Locale, LocaleBundle> = {
  fr: { code: 'fr', name: 'Français', nativeName: 'Français', translations: FR_TRANSLATIONS },
  en: { code: 'en', name: 'English', nativeName: 'English', translations: EN_TRANSLATIONS },
};

/* ══════════════════════════════════════════════════════════════════
   Core Translation Function
   ══════════════════════════════════════════════════════════════════ */

/**
 * Translate a key with optional variable interpolation.
 * Pure function, no React dependency.
 */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const translations = LOCALE_BUNDLES[locale]?.translations ?? FR_TRANSLATIONS;
  const fallbackTranslations = LOCALE_BUNDLES.fr.translations;

  let text = translations[key] ?? fallbackTranslations[key] ?? key;

  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, String(v));
    }
  }

  return text;
}

/**
 * Get the saved locale from localStorage, defaulting to 'fr'.
 */
export function getSavedLocale(): Locale {
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === 'en' || raw === 'fr') return raw;
  } catch { /* ignore */ }
  return 'fr';
}

/**
 * Save locale preference to localStorage.
 */
export function saveLocale(locale: Locale): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
}

/**
 * Get all available locale metadata.
 */
export function getAvailableLocales(): { code: Locale; name: string; nativeName: string }[] {
  return Object.values(LOCALE_BUNDLES).map(b => ({
    code: b.code,
    name: b.name,
    nativeName: b.nativeName,
  }));
}

/**
 * Get the full locale bundle.
 */
export function getLocaleBundle(locale: Locale): LocaleBundle {
  return LOCALE_BUNDLES[locale] ?? LOCALE_BUNDLES.fr;
}