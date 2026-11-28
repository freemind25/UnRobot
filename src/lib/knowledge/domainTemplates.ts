/**
 * UR-V4-2: Domain-Specific Knowledge Pack Templates
 *
 * Pre-configured knowledge packs for specific writing domains.
 * Each template defines domain-specific thresholds, patterns, and weights.
 */

import type { AIAnalysisResult } from "../textAnalysis";

// ── Public types ──────────────────────────────────────────────────────────

export type DomainType = "academic" | "journalistic" | "technical" | "creative" | "business" | "legal";

export interface DomainTemplate {
  id: DomainType;
  label: string;
  description: string;
  thresholds: Record<string, number>;
  weightOverrides: Record<string, number>;
  additionalPatterns: Array<{
    id: string;
    pattern: string;
    language: "fr" | "en" | "both";
    description: string;
  }>;
  styleProfile: {
    expectedBurstiness: [number, number];
    expectedVocabulary: [number, number];
    expectedTransition: [number, number];
    expectedPerfection: [number, number];
  };
}

// ── Domain templates ──────────────────────────────────────────────────────

export const DOMAIN_TEMPLATES: Record<DomainType, DomainTemplate> = {
  academic: {
    id: "academic",
    label: "Académique",
    description: "Textes universitaires, articles de recherche, mémoires",
    thresholds: {
      perfection: 65,
      transition: 55,
      voice: 25,
      vocabulary: 50,
    },
    weightOverrides: {
      perfection: 0.01,
      depth: 0.05,
    },
    additionalPatterns: [
      {
        id: "acad-citation",
        pattern: "\\([^)]+\\s*,\\s*\\d{4}\\)",
        language: "both",
        description: "Citations académiques (Auteur, année)",
      },
      {
        id: "acad-hedging",
        pattern: "\\b(il|elle)\\s+(semble|apparaît|pourrait|serait)\\b",
        language: "fr",
        description: "Hedging académique français",
      },
      {
        id: "acad-hedging-en",
        pattern: "\\b(it|this)\\s+(seems|appears|may|might|could)\\b",
        language: "en",
        description: "Academic hedging English",
      },
    ],
    styleProfile: {
      expectedBurstiness: [20, 50],
      expectedVocabulary: [20, 50],
      expectedTransition: [30, 60],
      expectedPerfection: [60, 95],
    },
  },

  journalistic: {
    id: "journalistic",
    label: "Journalistique",
    description: "Articles de presse, reportages, interviews",
    thresholds: {
      perfection: 45,
      transition: 40,
      voice: 15,
      burstiness: 60,
    },
    weightOverrides: {
      burstiness: 0.04,
      structure: 0.04,
    },
    additionalPatterns: [
      {
        id: "jour-attribution",
        pattern: "\\b(selon|d'après|according to)\\s+\\w+",
        language: "both",
        description: "Attribution de source",
      },
      {
        id: "jour-dateline",
        pattern: "\\b\\d{1,2}\\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|January|February|March|April|May|June|July|August|September|October|November|December)",
        language: "both",
        description: "Dateline journalistique",
      },
      {
        id: "jour-lead",
        pattern: "^(En|À|Le|La|Les|The|In|On)\\s+",
        language: "both",
        description: "Ouverture journalistique",
      },
    ],
    styleProfile: {
      expectedBurstiness: [30, 65],
      expectedVocabulary: [30, 60],
      expectedTransition: [20, 50],
      expectedPerfection: [40, 75],
    },
  },

  technical: {
    id: "technical",
    label: "Technique",
    description: "Documentation, guides, spécifications, manuels",
    thresholds: {
      perfection: 60,
      transition: 50,
      voice: 10,
      vocabulary: 45,
    },
    weightOverrides: {
      voice: 0.005,
      perfection: 0.015,
      vocabulary: 0.04,
    },
    additionalPatterns: [
      {
        id: "tech-numbered",
        pattern: "\\b\\d+\\s*[.)]\\s",
        language: "both",
        description: "Listes numérotées techniques",
      },
      {
        id: "tech-code-ref",
        pattern: "\\b[A-Z_]{2,}\\b",
        language: "both",
        description: "Références de code ou constantes",
      },
      {
        id: "tech-unit",
        pattern: "\\b\\d+(?:\\.\\d+)?\\s*(?:px|em|rem|%|ms|kb|mb|gb|s|Hz|W|V|A|°C|°F)\\b",
        language: "both",
        description: "Valeurs techniques avec unités",
      },
    ],
    styleProfile: {
      expectedBurstiness: [15, 45],
      expectedVocabulary: [15, 45],
      expectedTransition: [25, 55],
      expectedPerfection: [55, 90],
    },
  },

  creative: {
    id: "creative",
    label: "Créatif",
    description: "Fiction, poésie, scénarios, nouvelles",
    thresholds: {
      perfection: 25,
      transition: 20,
      voice: 60,
      burstiness: 65,
    },
    weightOverrides: {
      voice: 0.06,
      burstiness: 0.05,
      perfection: 0.005,
      vocabulary: 0.04,
    },
    additionalPatterns: [
      {
        id: "creat-dialogue",
        pattern: "«\\s*[^»]+\\s*»|\"[^\"]+\"",
        language: "both",
        description: "Dialogues entre guillemets",
      },
      {
        id: "creat-sensory",
        pattern: "\\b(rouge|bleu|vert|noir|blanc|doux|dur|froid|chaud|rouge|brillant|sombre|red|blue|green|black|white|soft|hard|cold|warm|bright|dark)\\b",
        language: "both",
        description: "Mots sensoriels",
      },
      {
        id: "creat-onomatopoeia",
        pattern: "\\b(boum|crac|paf|tic-tac|clac|splash|bang|crash|boom|whoosh|click|buzz)\\b",
        language: "both",
        description: "Onomatopées",
      },
    ],
    styleProfile: {
      expectedBurstiness: [45, 80],
      expectedVocabulary: [40, 70],
      expectedTransition: [10, 35],
      expectedPerfection: [20, 55],
    },
  },

  business: {
    id: "business",
    label: "Professionnel",
    description: "E-mails, rapports, propositions, présentations",
    thresholds: {
      perfection: 50,
      transition: 45,
      voice: 20,
      vocabulary: 35,
    },
    weightOverrides: {
      transition: 0.04,
      perfection: 0.02,
    },
    additionalPatterns: [
      {
        id: "biz-greeting",
        pattern: "^(Bonjour|Cher|Chère|Madame|Monsieur|Dear|Hello|Hi)\\b",
        language: "both",
        description: "Salutations professionnelles",
      },
      {
        id: "biz-jargon",
        pattern: "\\b(KPI|ROI|B2B|B2C|synergie|agile|pipeline|deliverable|stakeholder|milestone|feedback|onboarding|scalable)\\b",
        language: "both",
        description: "Jargon d'entreprise",
      },
      {
        id: "biz-closing",
        pattern: "\\b(cordialement|sincèrement|bien à vous|best regards|kind regards|sincerely)\\b",
        language: "both",
        description: "Formules de politesse",
      },
    ],
    styleProfile: {
      expectedBurstiness: [25, 55],
      expectedVocabulary: [25, 55],
      expectedTransition: [25, 55],
      expectedPerfection: [45, 80],
    },
  },

  legal: {
    id: "legal",
    label: "Juridique",
    description: "Contrats, clauses, avis juridiques, statuts",
    thresholds: {
      perfection: 70,
      transition: 60,
      voice: 5,
      vocabulary: 55,
    },
    weightOverrides: {
      voice: 0.002,
      perfection: 0.015,
      vocabulary: 0.05,
      depth: 0.04,
    },
    additionalPatterns: [
      {
        id: "legal-article",
        pattern: "\\bArticle\\s+\\d+|\\bSection\\s+\\d+|\\bClause\\s+\\d+",
        language: "both",
        description: "Références d'articles juridiques",
      },
      {
        id: "legal-formula",
        pattern: "\\b(aux termes de|conformément à|en vertu de|sous réserve de|pursuant to|in accordance with|subject to|hereby)\\b",
        language: "both",
        description: "Formules juridiques",
      },
      {
        id: "legal-defined",
        pattern: "\\b(?:«\\s*[^»]+\\s*»|\"[^\"]+\")\\s+(?:désigne|signifie|s'entend de|means|shall mean|refers to)\\b",
        language: "both",
        description: "Définitions de termes",
      },
    ],
    styleProfile: {
      expectedBurstiness: [10, 40],
      expectedVocabulary: [10, 40],
      expectedTransition: [35, 65],
      expectedPerfection: [65, 98],
    },
  },
};

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Récupère un modèle de domaine par identifiant.
 */
export function getDomainTemplate(domain: DomainType): DomainTemplate {
  const template = DOMAIN_TEMPLATES[domain];
  if (!template) {
    throw new Error(`Domaine inconnu : "${domain}"`);
  }
  return template;
}

/**
 * Applique un modèle de domaine à un résultat d'analyse.
 * Ajuste les scores en fonction des attentes du domaine :
 * par exemple, en domaine académique, une perfection élevée est
 * normale, donc son signal IA est réduit.
 */
export function applyDomainTemplate(
  analysis: AIAnalysisResult,
  template: DomainTemplate
): AIAnalysisResult {
  // Shallow clone
  const adjusted = { ...analysis };

  // Adjust individual metric scores based on domain thresholds
  const scoreFieldMap: Record<string, string> = {
    perfection: "perfectionScore",
    transition: "transitionScore",
    voice: "voiceScore",
    vocabulary: "vocabularyScore",
    burstiness: "burstinessScore",
    depth: "depthScore",
    structure: "structureScore",
  };

  for (const [metricKey, thresholdValue] of Object.entries(template.thresholds)) {
    const fieldName = scoreFieldMap[metricKey];
    if (!fieldName || !(fieldName in adjusted)) continue;

    const currentScore = (adjusted as Record<string, unknown>)[fieldName] as number;
    // If the score is below the domain's expected threshold, it's less suspicious.
    // Reduce the score proportionally: the closer to the threshold, the more reduction.
    if (currentScore < thresholdValue) {
      // Scale down: score becomes score * (1 - (threshold - score) / 100)
      const reduction = (thresholdValue - currentScore) / 200; // max 0.5 reduction
      const newScore = Math.max(0, Math.round(currentScore * (1 - reduction)));
      (adjusted as Record<string, unknown>)[fieldName] = newScore;
    }
  }

  return adjusted;
}

// ── Domain detection heuristics ────────────────────────────────────────────

const DOMAIN_MARKERS: Array<{
  domain: DomainType;
  patterns: Array<{ pattern: RegExp; weight: number }>;
}> = [
  {
    domain: "academic",
    patterns: [
      { pattern: /\([^)]+,\s*\d{4}\)/g, weight: 3 }, // citations
      { pattern: /\b(résultats?|results?|analyse|analysis|hypothèse|hypothesis|étude|study)\b/gi, weight: 1 },
      { pattern: /\b(fig\.|tableau|figure|table)\s*\d+/gi, weight: 2 },
    ],
  },
  {
    domain: "technical",
    patterns: [
      { pattern: /\b\d+\.\d+\.\d+\b/g, weight: 2 }, // version numbers
      { pattern: /\b(?:npm|pip|docker|git|API|HTTP|JSON|XML|SQL|CSS|HTML)\b/gi, weight: 2 },
      { pattern: /\b(config|setup|install|deploy|compile|debug|refactor)\b/gi, weight: 1 },
    ],
  },
  {
    domain: "journalistic",
    patterns: [
      { pattern: /\b(selon|d'après|according to|a déclaré|a indiqué|reported|stated)\b/gi, weight: 2 },
      { pattern: /\b(?:AFP|Reuters|AP|BBC|Le Monde|Le Figaro|The Guardian|The Times)\b/gi, weight: 3 },
      { pattern: /\b\w+\s+(a expliqué|a précisé|a souligné|explained|stated|added)\b/gi, weight: 1 },
    ],
  },
  {
    domain: "creative",
    patterns: [
      { pattern: /«[^»]+»|"[^"]+"/g, weight: 1 }, // dialogues
      { pattern: /\b(chapitre|chapter)\s+\d+/gi, weight: 2 },
      { pattern: /\b(rouge|bleu|sombre|lumière|brillait|red|blue|dark|light|shone|whispered|cried)\b/gi, weight: 1 },
    ],
  },
  {
    domain: "business",
    patterns: [
      { pattern: /\b(KPI|ROI|B2B|B2C|synergie|pipeline|deliverable|stakeholder)\b/gi, weight: 2 },
      { pattern: /\b(cordialement|bien à vous|best regards|kind regards)\b/gi, weight: 3 },
      { pattern: /\b(réunion|meeting|projet|project|budget|facture|invoice)\b/gi, weight: 1 },
    ],
  },
  {
    domain: "legal",
    patterns: [
      { pattern: /\bArticle\s+\d+/gi, weight: 3 },
      { pattern: /\b(aux termes de|conformément à|en vertu de|pursuant to|in accordance with)\b/gi, weight: 2 },
      { pattern: /\b(tribunal|cour|jugement|juridique|court|tribunal|ruling|statute|clause)\b/gi, weight: 2 },
    ],
  },
];

/**
 * Détecte le domaine d'écriture probable d'un texte.
 * Retourne null si aucun domaine n'est identifié avec suffisamment de confiance.
 */
export function detectDomain(text: string): DomainType | null {
  const scores: Record<DomainType, number> = {
    academic: 0,
    journalistic: 0,
    technical: 0,
    creative: 0,
    business: 0,
    legal: 0,
  };

  for (const domainInfo of DOMAIN_MARKERS) {
    for (const { pattern, weight } of domainInfo.patterns) {
      // Reset lastIndex for global patterns
      pattern.lastIndex = 0;
      const matches = text.match(pattern);
      if (matches) {
        scores[domainInfo.domain] += matches.length * weight;
      }
    }
  }

  // Find the domain with the highest score
  let bestDomain: DomainType | null = null;
  let bestScore = 0;
  for (const [domain, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain as DomainType;
    }
  }

  // Require a minimum score to avoid false positives
  return bestScore >= 2 ? bestDomain : null;
}