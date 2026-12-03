/**
 * Utilitaires de diversification textuelle.
 *
 * Permettent de transformer du texte tout en préservant son sens, dans le but
 * de réduire les patterns prévisibles associés à la génération par IA. Toutes
 * les fonctions sont pures (pas d'effets de bord) et peuvent être utilisées en
 * amont de l'analyse ou comme suggestions de réécriture.
 *
 * Ce module est la source unique des tables de connecteurs et de phrases
 * typiques de l'IA. modClauseRotation l'importe : la dépendance va dans un seul
 * sens (modClauseRotation → textDiversification), ce qui évite toute
 * duplication de données et tout cycle d'imports.
 */

/**
 * Alternatives aux connecteurs/phrases typiques de l'IA (français).
 * L'ordre des clés définit l'ordre de rotation utilisé par modClauseRotation.
 */
export const FR_AI_PHRASE_ALTERNATIVES = {
  "en outre": ["de plus", "par ailleurs", "qui plus est"],
  "cependant": ["toutefois", "néanmoins", "pourtant"],
  "par conséquent": ["donc", "ainsi", "en conséquence"],
  "de plus": ["en outre", "par ailleurs", "qui plus est"],
  "par ailleurs": ["en outre", "d'autre part", "de surcroît"],
  "néanmoins": ["toutefois", "cependant", "pourtant"],
  "toutefois": ["cependant", "néanmoins", "pourtant"],
  "de surcroît": ["en outre", "de plus", "qui plus est"],
  "il convient de noter que": ["il est utile de souligner que", "il faut noter que", "on observe que"],
  "cette approche permet de": ["cette méthode permet de", "cette solution permet de", "l'approche consiste à"],
  "à savoir": ["c'est-à-dire", "notamment", "en particulier"],
  "en effet": ["effectivement", "de fait", "en réalité"],
} as const;

/** Alternatives aux phrases typiques de l'IA (anglais). */
export const EN_AI_PHRASE_ALTERNATIVES = {
  "in conclusion": ["to sum up", "in summary", "overall"],
  "therefore": ["so", "as a result", "hence"],
  "furthermore": ["also", "moreover", "additionally"],
  "however": ["but", "yet", "nevertheless"],
} as const;

/** Connecteurs français pouvant être pivotés, dans l'ordre de rotation. */
export type RotatableConnector = keyof typeof FR_AI_PHRASE_ALTERNATIVES;

export const ROTATABLE_CONNECTORS: readonly RotatableConnector[] = Object.keys(
  FR_AI_PHRASE_ALTERNATIVES,
) as RotatableConnector[];

/** Patterns de phrases typiques de l'IA comptabilisés par modClauseRotation. */
export const AI_PHRASE_PATTERNS: readonly RegExp[] = [
  // French AI overused patterns
  /\b(en outre|cette approche permet|il convient de noter|cette méthode permet)\b/gi,
  // English AI overused patterns
  /\b(in furthermore|consequently|therefore|hence)\b/gi,
];

/**
 * Remplace les phrases typiques de l'IA par des alternatives plus variées.
 *
 * Les remplacements sont appliqués en une seule passe sur le texte d'origine :
 * une alternative insérée n'est jamais re-traitée. `replacements` compte chaque
 * occurrence remplacée.
 */
export function diversifyPhrases(text: string, language: "fr" | "en" = "fr"): {
  transformedText: string;
  replacements: number;
} {
  const alternatives = (
    language === "fr" ? FR_AI_PHRASE_ALTERNATIVES : EN_AI_PHRASE_ALTERNATIVES
  ) as Readonly<Record<string, readonly string[]>>;

  const phrases = Object.keys(alternatives);
  if (phrases.length === 0) {
    return { transformedText: text, replacements: 0 };
  }

  const firstAlternative = new Map(
    phrases.map((phrase) => [phrase.toLowerCase(), alternatives[phrase][0]]),
  );
  const pattern = new RegExp(`(${phrases.join("|")})`, "gi");

  let replacements = 0;
  const transformedText = text.replace(pattern, (match) => {
    const alternative = firstAlternative.get(match.toLowerCase());
    if (alternative === undefined) return match;
    replacements++;
    return alternative;
  });

  return { transformedText, replacements };
}

/**
 * Compte les patterns IA détectables dans le texte.
 * Renvoie le détail des patterns fréquents.
 */
export function countAIPatterns(text: string): {
  patternCount: number;
  patternDetails: Record<string, number>;
} {
  const details: Record<string, number> = {};
  let total = 0;

  // Patterns français courants
  const frPatterns = [
    { regex: /\b(en outre)\b/gi, key: "en_outre" },
    { regex: /\b(il convient de noter)\b/gi, key: "il_convient_de_noter" },
    { regex: /\b(cette approche permet)\b/gi, key: "cette_approche_permet" },
    { regex: /\b(par conséquent)\b/gi, key: "par_conséquent" },
    { regex: /\b(néanmoins)\b/gi, key: "néanmoins" },
  ];

  // Patterns anglais courants
  const enPatterns = [
    { regex: /\b(in conclusion)\b/gi, key: "in_conclusion" },
    { regex: /\b(therefore)\b/gi, key: "therefore" },
    { regex: /\b(furthermore)\b/gi, key: "furthermore" },
    { regex: /\b(however)\b/gi, key: "however" },
  ];

  const allPatterns = [...frPatterns, ...enPatterns];

  for (const { regex, key } of allPatterns) {
    const matches = text.match(regex);
    const count = matches ? matches.length : 0;
    if (count > 0) {
      details[key] = count;
      total += count;
    }
  }

  return {
    patternCount: total,
    patternDetails: details,
  };
}
