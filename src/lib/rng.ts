/**
 * Générateur pseudo-aléatoire déterministe (décision D4 — bug de monotonie).
 *
 * Le moteur d'humanisation utilisait Math.random() non seedé à 5 endroits :
 * deux appels avec des intensités différentes partaient du même texte mais
 * pas du même « hasard », ce qui rendait l'invariant de monotonie
 * (aggressive ≥ moderate ≥ light) faux dans ~27 % des exécutions.
 *
 * LCG classique (Numerical Recipes) : suffisant pour choisir des variantes
 * de réécriture, reproductible, zéro dépendance.
 */

/** Générateur : retourne un nombre dans [0, 1). */
export type Rng = () => number;

/**
 * Crée un générateur déterministe à partir d'une graine.
 * Même graine + même séquence d'appels = même séquence de valeurs.
 */
export function createSeededRng(seed: number): Rng {
  let s = seed >>> 0;
  // État nul = séquence dégénérée pour un LCG → graine de secours non triviale.
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    // Division par 2^32 (et non 2^32-1) : le résultat est STRICTEMENT < 1,
    // donc pick() ne peut jamais produire arr[arr.length] (undefined).
    // L'implémentation historique (targetedHumanizer.seedRandom) divisait par
    // 2^32-1 et pouvait retourner exactement 1.0 → index hors bornes latent.
    return (s >>> 0) / 0x100000000;
  };
}

/**
 * Graine par défaut d'un appel produit : variété conservée entre les runs
 * (comportement identique à l'ancien Math.random éparpillé), tout en
 * permettant la reproductibilité via HumanizeOptions.seed.
 */
export function randomSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}
