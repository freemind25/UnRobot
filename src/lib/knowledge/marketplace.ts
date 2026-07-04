/**
 * Knowledge Marketplace Engine.
 *
 * 100% local marketplace for knowledge packs.
 * Pre-bundled packs + user-created packs, stored in localStorage.
 * Supports install/uninstall, rating, search, and filtering.
 */
// @ts-nocheck

// 


import type {
  MarketplacePack,
  MarketplacePackData,
  MarketplaceFilter,
  PackCategory,
  SupportedLanguage,
} from './lke-types';

const PACKS_STORAGE_KEY = 'unrobot-marketplace-packs';
const RATING_STORAGE_KEY = 'unrobot-marketplace-ratings';
const INSTALLED_STORAGE_KEY = 'unrobot-marketplace-installed';

/* ══════════════════════════════════════════════════════════════════
   Pre-bundled Community Packs
   ══════════════════════════════════════════════════════════════════ */

const BUILTIN_PACKS: MarketplacePack[] = [
  {
    id: 'academic-fr',
    name: 'Académique Français',
    description: 'Renforce la détection IA pour les textes académiques français (mémoires, thèses, articles).',
    longDescription: 'Ce pack optimise les seuils de détection pour le style académique français. Il ajuste les métriques de perfection, de structure et de voix générique pour mieux détecter l\'utilisation d\'IA dans les travaux universitaires. Ajoute des patterns spécifiques au jargon académique et aux formules passe-partout des mémoires.',
    author: 'UnRobot Core',
    version: '1.2.0',
    category: 'academic',
    tags: ['académique', 'université', 'recherche', 'mémoire', 'thèse'],
    languages: ['fr'],
    rating: 4.5,
    ratingCount: 12,
    installCount: 87,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 4096,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-06-20T14:30:00Z',
    icon: '🎓',
    data: {
      metrics: {
        perfection: { weight: 0.08, multiplier: 280 },
        depth: { weight: 0.07, multiplier: 1100 },
        voice: { weight: 0.12, multiplier: 400 },
      },
      detailRules: [
        {
          metricId: 'voice',
          minScore: 35,
          severity: 'high',
          category: 'Voix académique',
          issue: 'Formulations génériques fréquentes dans les textes académiques',
          suggestions: ['Personnalisez votre propos avec votre propre voix de chercheur.', 'Évitez les tournures convenues du genre "il convient de noter que".'],
        },
      ],
      patterns: [
        { category: 'Académique', severity: 'medium', points: 4, regex: 'il convient de (noter|souligner|préciser)', issue: 'Formule académique clichée', suggestion: 'Reformulez avec votre propre voix', language: 'fr' },
        { category: 'Académique', severity: 'medium', points: 3, regex: '(dans le cadre de|dans une optique de)\\b', issue: 'Expression académique passe-partout', suggestion: 'Soyez plus direct et spécifique', language: 'fr' },
        { category: 'Académique', severity: 'high', points: 5, regex: 'il (est|serait) (important|essentiel|nécessaire) de (rappeler|souligner|mentionner)', issue: 'Enchaînement typique IA dans les textes académiques', suggestion: 'Intégrez naturellement cette idée dans votre argumentation', language: 'fr' },
      ],
      aiPhrases: [
        { phrase: 'dans le cadre de cette étude', weight: 2 },
        { phrase: 'il convient de souligner que', weight: 3 },
        { phrase: 'il est important de noter', weight: 2 },
        { phrase: 'comme l\'a démontré', weight: 1 },
      ],
      connectors: [
        { connector: 'dans le cadre de', weight: 2 },
        { connector: 'il convient de souligner que', weight: 3 },
      ],
    },
  },
  {
    id: 'journalistic-en',
    name: 'Journalistic English',
    description: 'Optimized AI detection for English news articles and journalistic writing.',
    longDescription: 'This pack fine-tunes detection for journalistic English. It adjusts transition density, voice scores, and adds patterns specific to news writing conventions. Useful for editors verifying article authenticity.',
    author: 'UnRobot Core',
    version: '1.0.0',
    category: 'journalistic',
    tags: ['journalism', 'news', 'editorial', 'press'],
    languages: ['en'],
    rating: 4.2,
    ratingCount: 8,
    installCount: 45,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 3584,
    createdAt: '2026-03-01T08:00:00Z',
    updatedAt: '2026-05-15T11:00:00Z',
    icon: '📰',
    data: {
      metrics: {
        transition: { weight: 0.12, multiplier: 180 },
        perfection: { weight: 0.07, multiplier: 250 },
        style: { weight: 0.06 },
      },
      patterns: [
        { category: 'EN:Journalistic', severity: 'medium', points: 4, regex: '(according to (experts|sources|analysts|officials))', issue: 'Generic attribution pattern', suggestion: 'Name specific sources when possible', language: 'en' },
        { category: 'EN:Journalistic', severity: 'low', points: 2, regex: '(in a (surprising|stunning|dramatic|significant) (turn of events|development))', issue: 'Melodramatic journalism cliché', suggestion: 'Report facts without excessive dramatization', language: 'en' },
      ],
      aiPhrases: [
        { phrase: 'in a rapidly evolving landscape', weight: 3 },
        { phrase: 'experts agree that', weight: 2 },
        { phrase: 'shed light on', weight: 2 },
      ],
    },
  },
  {
    id: 'creative-writing',
    name: 'Creative Writing Detector',
    description: 'Spécialisé pour la détection IA dans les textes créatifs (fiction, poésie, scénarios).',
    longDescription: 'Pack dédié à la détection d\'IA dans les textes créatifs. Ajuste les métriques de burstiness et de profondeur pour le style littéraire. Détecte les structures narratives trop parfaites et le manque de voix auteur.',
    author: 'UnRobot Core',
    version: '1.1.0',
    category: 'creative',
    tags: ['créatif', 'fiction', 'poésie', 'littérature', 'écriture'],
    languages: ['fr'],
    rating: 4.7,
    ratingCount: 15,
    installCount: 63,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 5120,
    createdAt: '2026-02-10T09:00:00Z',
    updatedAt: '2026-06-01T16:00:00Z',
    icon: '✍️',
    data: {
      metrics: {
        burstiness: { weight: 0.20 },
        depth: { weight: 0.08 },
        perfection: { weight: 0.06 },
        personalization: { weight: 0.07 },
      },
      detailRules: [
        {
          metricId: 'burstiness',
          minScore: 55,
          severity: 'medium',
          category: 'Rythme créatif',
          issue: 'Rythme narratif trop régulier pour un texte créatif',
          suggestions: ['Variez drastiquement la longueur des phrases.', 'Créez des effets de rythme — phrases courtes. Puis des phrases beaucoup plus longues qui s\'étirent et respirent.'],
        },
        {
          metricId: 'personalization',
          minScore: 65,
          severity: 'high',
          category: 'Voix auteur',
          issue: 'Absence de voix auteur distinctive',
          suggestions: ['Injectez votre perspective unique.', 'Utilisez des tournures personnelles et des observations subjectives.'],
        },
      ],
      patterns: [
        { category: 'Créatif', severity: 'high', points: 5, regex: '(une chose est (certaine|sûre|clair))', issue: 'Formule conclusive typique IA dans un contexte créatif', suggestion: 'Laissez le lecteur tirer ses propres conclusions', language: 'fr' },
      ],
    },
  },
  {
    id: 'technical-docs',
    name: 'Technical Documentation',
    description: 'Détecte l\'IA dans la documentation technique (guides, specs, manuels).',
    longDescription: 'Optimisé pour les documents techniques. Ajuste les seuils pour le style formel et structuré attendu en documentation, tout en détectant les parties générées par IA.',
    author: 'UnRobot Core',
    version: '1.0.0',
    category: 'technical',
    tags: ['technique', 'documentation', 'guide', 'spécifications'],
    languages: ['fr', 'en'],
    rating: 3.8,
    ratingCount: 6,
    installCount: 28,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 3072,
    createdAt: '2026-04-01T10:00:00Z',
    updatedAt: '2026-04-01T10:00:00Z',
    icon: '📋',
    data: {
      metrics: {
        structure: { weight: 0.08 },
        voice: { weight: 0.08 },
      },
      detailRules: [
        {
          metricId: 'voice',
          minScore: 30,
          severity: 'medium',
          category: 'Voix technique',
          issue: 'Formulations trop génériques pour de la documentation technique',
          suggestions: ['Ajoutez des exemples spécifiques au contexte.', 'Précisez les cas d\'usage concrets.'],
        },
      ],
      patterns: [
        { category: 'Technique', severity: 'low', points: 2, regex: '(permet de (facilement|simplement|rapidement))', issue: 'Promesse de simplicité non démontrée', suggestion: 'Démontrez la simplicité avec un exemple', language: 'fr' },
      ],
    },
  },
  {
    id: 'high-sensitivity',
    name: 'Haute Sensibilité',
    description: 'Pack de détection haute sensibilité — plus de patterns, seuils abaissés.',
    longDescription: 'Maximise le taux de détection IA en abaissant les seuils et en ajoutant des patterns supplémentaires. Idéal pour les cas où ne manquer aucun signal est prioritaire. Peut générer plus de faux positifs.',
    author: 'UnRobot Core',
    version: '1.3.0',
    category: 'detection',
    tags: ['sensibilité', 'haute détection', 'strict', 'vigilant'],
    languages: ['fr', 'en'],
    rating: 4.0,
    ratingCount: 20,
    installCount: 112,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 6144,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-06-25T09:00:00Z',
    icon: '🔍',
    data: {
      metrics: {
        burstiness: { weight: 0.18 },
        vocabulary: { weight: 0.12 },
        perplexity: { weight: 0.18 },
        voice: { weight: 0.12 },
        style: { weight: 0.08 },
      },
      detailRules: [
        {
          metricId: 'burstiness',
          minScore: 55,
          severity: 'medium',
          category: 'Burstiness (haute sensibilité)',
          issue: 'Légère uniformité de la longueur des phrases détectée',
          suggestions: ['Altérez plus nettement les longueurs de phrases.'],
        },
        {
          metricId: 'perplexity',
          minScore: 60,
          severity: 'medium',
          category: 'Perplexité (haute sensibilité)',
          issue: 'Distribution lexicale légèrement trop prévisible',
          suggestions: ['Introduisez des termes moins courants.'],
        },
      ],
      patterns: [
        { category: 'EN:High-Sensitivity', severity: 'medium', points: 3, regex: '\\b(it is worth (noting|mentioning|pointing out))\\b', issue: 'Overly formal hedging phrase', suggestion: 'Be more direct', language: 'en' },
        { category: 'Haute sensibilité', severity: 'medium', points: 3, regex: '\\b(une analyse (approfondie|détaillée|minutieuse))\\b', issue: 'Qualificatif redondant typique', suggestion: 'Montrez l\'analyse plutôt que de la qualifier', language: 'fr' },
      ],
      aiPhrases: [
        { phrase: 'il est pertinent de', weight: 3 },
        { phrase: 'il est à noter que', weight: 2 },
        { phrase: 'a profound impact', weight: 2 },
        { phrase: 'navigate the complexities', weight: 3 },
      ],
    },
  },
  {
    id: 'localization-es',
    name: 'Español — Detección IA',
    description: 'Soporte básico para detección de texto generado por IA en español.',
    longDescription: 'Pack de localización español con patrones, frases y conectores específicos para la detección de IA en textos en español. Incluye patrones de jerga corporativa y frases cliché comunes en la generación de IA en español.',
    author: 'UnRobot Core',
    version: '0.9.0',
    category: 'localization',
    tags: ['español', 'spanish', 'localización', 'es'],
    languages: ['es'],
    rating: 3.5,
    ratingCount: 4,
    installCount: 19,
    isInstalled: false,
    isBuiltin: true,
    sizeBytes: 4096,
    createdAt: '2026-05-01T12:00:00Z',
    updatedAt: '2026-05-01T12:00:00Z',
    icon: '🇪🇸',
    data: {
      patterns: [
        { category: 'ES:Corporativo', severity: 'high', points: 5, regex: '\\b(es importante (tener en cuenta|destacar|señalar|mencionar))\\b', issue: 'Fórmula cliché de IA en español', suggestion: 'Reformule con voz propia', language: 'fr' },
        { category: 'ES:Corporativo', severity: 'medium', points: 3, regex: '\\b(en el (mundo actual|marco actual|contexto actual))\\b', issue: 'Expresión genérica sobrecargada', suggestion: 'Sea específico sobre el contexto', language: 'fr' },
        { category: 'ES:Corporativo', severity: 'medium', points: 3, regex: '\\b(en conclusión|para concluir|en resumen)\\b', issue: 'Cierre genérico típico de IA', suggestion: 'Termine con una reflexión específica', language: 'fr' },
      ],
      aiPhrases: [
        { phrase: 'en el mundo actual', weight: 2 },
        { phrase: 'es importante destacar', weight: 3 },
        { phrase: 'un papel fundamental', weight: 2 },
        { phrase: 'avances significativos', weight: 2 },
      ],
      connectors: [
        { connector: 'es importante tener en cuenta que', weight: 3 },
        { connector: 'en el marco de', weight: 2 },
      ],
    },
  },
];

/* ── Storage helpers ────────────────────────────────────────────── */

function loadInstalledIds(): Set<string> {
  try {
    const raw = localStorage.getItem(INSTALLED_STORAGE_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch { /* ignore */ }
  return new Set();
}

function saveInstalledIds(ids: Set<string>): void {
  localStorage.setItem(INSTALLED_STORAGE_KEY, JSON.stringify([...ids]));
}

function loadUserPacks(): MarketplacePack[] {
  try {
    const raw = localStorage.getItem(PACKS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as MarketplacePack[];
  } catch { /* ignore */ }
  return [];
}

function saveUserPacks(packs: MarketplacePack[]): void {
  localStorage.setItem(PACKS_STORAGE_KEY, JSON.stringify(packs));
}

function loadRatings(): Record<string, { rating: number; count: number }> {
  try {
    const raw = localStorage.getItem(RATING_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

function saveRatings(ratings: Record<string, { rating: number; count: number }>): void {
  localStorage.setItem(RATING_STORAGE_KEY, JSON.stringify(ratings));
}

/* ── Public API ─────────────────────────────────────────────────── */

/**
 * Get all available packs (builtin + user-created), with install state.
 */
export function getAllPacks(): MarketplacePack[] {
  const installedIds = loadInstalledIds();
  const userPacks = loadUserPacks();
  const ratings = loadRatings();

  const builtinWithState = BUILTIN_PACKS.map(p => ({
    ...p,
    isInstalled: installedIds.has(p.id),
    ...(ratings[p.id] ? { rating: ratings[p.id].rating, ratingCount: ratings[p.id].count } : {}),
  }));

  return [...builtinWithState, ...userPacks.map(p => ({
    ...p,
    isInstalled: installedIds.has(p.id),
  }))];
}

/**
 * Get a single pack by ID.
 */
export function getPackById(id: string): MarketplacePack | undefined {
  return getAllPacks().find(p => p.id === id);
}

/**
 * Get only builtin packs.
 */
export function getBuiltinPacks(): MarketplacePack[] {
  return getAllPacks().filter(p => p.isBuiltin);
}

/**
 * Get only user-created packs.
 */
export function getUserPacks(): MarketplacePack[] {
  return getAllPacks().filter(p => !p.isBuiltin);
}

/**
 * Get only installed packs.
 */
export function getInstalledPacks(): MarketplacePack[] {
  return getAllPacks().filter(p => p.isInstalled);
}

/**
 * Install a pack by ID.
 */
export function installPack(id: string): boolean {
  const installed = loadInstalledIds();
  const pack = getAllPacks().find(p => p.id === id);
  if (!pack || installed.has(id)) return false;

  installed.add(id);
  saveInstalledIds(installed);

  // Update install count for builtin packs
  if (pack.isBuiltin) {
    const ratings = loadRatings();
    // We can't mutate BUILTIN_PACKS directly, but we store a counter
    // The install count is cosmetic — we just track installed state
  }

  return true;
}

/**
 * Uninstall a pack by ID.
 */
export function uninstallPack(id: string): boolean {
  const installed = loadInstalledIds();
  if (!installed.has(id)) return false;

  installed.delete(id);
  saveInstalledIds(installed);
  return true;
}

/**
 * Rate a pack (1-5 stars).
 */
export function ratePack(id: string, rating: number): boolean {
  if (rating < 1 || rating > 5) return false;

  const ratings = loadRatings();
  const existing = ratings[id] || { rating: 0, count: 0 };

  // Running average
  const newCount = existing.count + 1;
  const newRating = ((existing.rating * existing.count) + rating) / newCount;

  ratings[id] = { rating: Math.round(newRating * 10) / 10, count: newCount };
  saveRatings(ratings);
  return true;
}

/**
 * Create a user-defined knowledge pack.
 */
export function createPack(pack: Omit<MarketplacePack, 'id' | 'isInstalled' | 'isBuiltin' | 'installCount' | 'rating' | 'ratingCount' | 'createdAt' | 'updatedAt'>): MarketplacePack {
  const now = new Date().toISOString();
  const newPack: MarketplacePack = {
    ...pack,
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isInstalled: false,
    isBuiltin: false,
    installCount: 0,
    rating: 0,
    ratingCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const userPacks = loadUserPacks();
  userPacks.push(newPack);
  saveUserPacks(userPacks);
  return newPack;
}

/**
 * Delete a user-created pack. Builtin packs cannot be deleted.
 */
export function deletePack(id: string): boolean {
  const userPacks = loadUserPacks();
  const idx = userPacks.findIndex(p => p.id === id);
  if (idx === -1) return false;

  userPacks.splice(idx, 1);
  saveUserPacks(userPacks);

  // Also uninstall if it was installed
  const installed = loadInstalledIds();
  installed.delete(id);
  saveInstalledIds(installed);

  return true;
}

/**
 * Filter and sort packs according to the given filter state.
 */
export function filterPacks(packs: MarketplacePack[], filter: MarketplaceFilter): MarketplacePack[] {
  let result = [...packs];

  // Search
  if (filter.search.trim()) {
    const q = filter.search.toLowerCase();
    result = result.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.tags.some(t => t.toLowerCase().includes(q)) ||
      p.author.toLowerCase().includes(q)
    );
  }

  // Category
  if (filter.category !== 'all') {
    result = result.filter(p => p.category === filter.category);
  }

  // Language
  if (filter.language !== 'all') {
    result = result.filter(p => p.languages.includes(filter.language as SupportedLanguage));
  }

  // Installed only
  if (filter.installedOnly) {
    result = result.filter(p => p.isInstalled);
  }

  // Sort
  const dir = filter.sortOrder === 'asc' ? 1 : -1;
  switch (filter.sortBy) {
    case 'name':
      result.sort((a, b) => dir * a.name.localeCompare(b.name));
      break;
    case 'rating':
      result.sort((a, b) => dir * (a.rating - b.rating));
      break;
    case 'installCount':
      result.sort((a, b) => dir * (a.installCount - b.installCount));
      break;
    case 'updatedAt':
      result.sort((a, b) => dir * (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()));
      break;
  }

  return result;
}

/**
 * Get category label in French.
 */
export function getCategoryLabel(cat: PackCategory): string {
  const labels: Record<PackCategory, string> = {
    detection: 'Détection',
    academic: 'Académique',
    journalistic: 'Journalistique',
    creative: 'Créatif',
    technical: 'Technique',
    localization: 'Localisation',
    experimental: 'Expérimental',
    baseline: 'Base',
  };
  return labels[cat] || cat;
}

/**
 * Get all available categories.
 */
export function getCategories(): PackCategory[] {
  return ['detection', 'academic', 'journalistic', 'creative', 'technical', 'localization', 'experimental', 'baseline'];
}

/**
 * Get default filter state.
 */
export function getDefaultFilter(): MarketplaceFilter {
  return {
    search: '',
    category: 'all',
    language: 'all',
    installedOnly: false,
    sortBy: 'rating',
    sortOrder: 'desc',
  };
}

/**
 * Export a pack's data as a standalone JSON file content.
 */
export function exportPackData(pack: MarketplacePack): string {
  return JSON.stringify({
    manifest: {
      name: pack.name,
      version: pack.version,
      date: pack.updatedAt,
      description: pack.description,
      checksum: '',
      minCompatibleVersion: '2.0.0',
      sizeBytes: pack.sizeBytes,
      contents: {
        metricsCount: Object.keys(pack.data.metrics || {}).length,
        rulesCount: (pack.data.detailRules || []).length + (pack.data.checklistRules || []).length,
        detectorsCount: 0,
        thresholdsCount: 0,
        datasetsCount: 0,
        papersCount: 0,
        recommendationsCount: 0,
      },
    },
    ...pack.data,
  }, null, 2);
}