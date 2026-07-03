/**
 * Patterns IA — Re-export shim vers le LIC.
 *
 * Les données vivent désormais dans :
 *   - src/lib/knowledge/patterns-fr.ts (patterns français)
 *   - src/lib/knowledge/patterns-en.ts (patterns anglais + structurels)
 *
 * Ce fichier conserve l'API publique pour la rétro-compatibilité.
 */

import { knowledge } from "./knowledge/registry";

export type { PatternDef } from "./knowledge/types";

/** @deprecated Use knowledge.patterns() from the LIC instead. */
export const AI_PATTERNS = knowledge.patterns();