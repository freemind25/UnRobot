/**
 * Linguistic Intelligence Core (LIC) — Phrases IA et Connecteurs.
 *
 * Listes de phrases génériques et connecteurs logiques typiques de l'IA,
 * avec poids de risque. Migré depuis aiPhrases.ts et connectors.ts.
 *
 * Sprint 12 — LIC Migration.
 */

import type { WeightedPhrase, WeightedConnector } from "./types";

// ── Phrases génériques typiques de l'IA ─────────────────────────────────

export const AI_PHRASES: readonly WeightedPhrase[] = [
  // Fort risque
  { phrase: "en outre", weight: 3 },
  { phrase: "de plus", weight: 2 },
  { phrase: "par ailleurs", weight: 3 },
  { phrase: "en conclusion", weight: 3 },
  { phrase: "il convient de noter", weight: 3 },
  { phrase: "cette approche permet", weight: 3 },
  { phrase: "approche innovante", weight: 3 },
  { phrase: "solution pertinente", weight: 3 },
  { phrase: "enjeux majeurs", weight: 3 },
  { phrase: "impact significatif", weight: 3 },
  { phrase: "contexte en constante évolution", weight: 3 },
  { phrase: "perspectives prometteuses", weight: 3 },
  // Moyen risque
  { phrase: "il est important de", weight: 2 },
  { phrase: "il est essentiel de", weight: 2 },
  { phrase: "dans le monde actuel", weight: 2 },
  { phrase: "à l'ère du", weight: 2 },
  { phrase: "force est de constater", weight: 2 },
  { phrase: "pour conclure", weight: 2 },
  { phrase: "avancée majeure", weight: 2 },
  { phrase: "potentiel considérable", weight: 2 },
  { phrase: "défis majeurs", weight: 2 },
  { phrase: "progrès significatifs", weight: 2 },
  // EN
  { phrase: "in today's world", weight: 2 },
  { phrase: "it is important to", weight: 2 },
  { phrase: "plays a crucial role", weight: 2 },
  { phrase: "delve into", weight: 3 },
  { phrase: "a testament to", weight: 2 },
  { phrase: "in conclusion", weight: 3 },
  // Faible risque
  { phrase: "however", weight: 1 },
  { phrase: "moreover", weight: 1 },
  { phrase: "furthermore", weight: 1 },
  { phrase: "therefore", weight: 1 },
  { phrase: "consequently", weight: 1 },
  // AR — Fort risque
  { phrase: "من الجدير بالذكر", weight: 3 },
  { phrase: "يجدر بالذكر", weight: 3 },
  { phrase: "بالإضافة إلى ذلك", weight: 3 },
  { phrase: "في هذا السياق", weight: 3 },
  { phrase: "علاوة على ذلك", weight: 3 },
  { phrase: "من هذا المنطلق", weight: 2 },
  // AR — Moyen risque
  { phrase: "من المهم أن", weight: 2 },
  { phrase: "في عالم اليوم", weight: 2 },
  { phrase: "يلعب دوراً محورياً", weight: 2 },
  { phrase: "لا يمكن إنكار", weight: 2 },
  { phrase: "في الختام", weight: 2 },
  { phrase: "ومن ثم", weight: 2 },
  { phrase: "وبالتالي", weight: 1 },
  { phrase: "ومن ناحية أخرى", weight: 1 },
] as const;

// ── Connecteurs logiques avec poids de risque IA ────────────────────────

export const WEIGHTED_CONNECTORS: readonly WeightedConnector[] = [
  // Fort risque
  { connector: "en outre", weight: 3 },
  { connector: "il convient de noter que", weight: 3 },
  { connector: "cette approche permet de", weight: 3 },
  { connector: "il est important de souligner", weight: 2 },
  { connector: "par conséquent", weight: 2 },
  // Risque moyen
  { connector: "en effet", weight: 1 },
  { connector: "cependant", weight: 1 },
  { connector: "de plus", weight: 2 },
  { connector: "par ailleurs", weight: 2 },
  { connector: "néanmoins", weight: 1 },
  { connector: "toutefois", weight: 1 },
  { connector: "de surcroît", weight: 2 },
  { connector: "en conclusion", weight: 3 },
  // EN
  { connector: "however", weight: 1 },
  { connector: "moreover", weight: 1 },
  { connector: "furthermore", weight: 1 },
  { connector: "therefore", weight: 1 },
  { connector: "consequently", weight: 1 },
  { connector: "in conclusion", weight: 3 },
  // AR — Fort risque
  { connector: "بالإضافة إلى ذلك", weight: 3 },
  { connector: "علاوة على ذلك", weight: 3 },
  { connector: "في هذا الإطار", weight: 2 },
  { connector: "من هذا المنطلق", weight: 2 },
  { connector: "ومن ثم", weight: 2 },
  { connector: "وبالتالي", weight: 2 },
  // AR — Moyen risque
  { connector: "من ناحية أخرى", weight: 1.5 },
  { connector: "في هذا السياق", weight: 1.5 },
  { connector: "ومع ذلك", weight: 1 },
  { connector: "غير أنه", weight: 1 },
  { connector: "في الواقع", weight: 1 },
] as const;