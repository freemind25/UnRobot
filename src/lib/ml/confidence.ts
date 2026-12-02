/**
 * Confiance partagée par tous les prédicteurs (embarqué, ONNX, transfert).
 *
 * C'est l'éloignement de la décision : 0 à l'incertitude (p = 0,5), 1 aux
 * extrêmes (p = 0 ou 1). L'inverse — max(p, 1 - p) — donnerait 1 pour une
 * prédiction hasardeuse.
 *
 * Définition unique : une divergence entre les prédicteurs est un bug.
 */

/** Confiance brute dans [0, 1]. */
export function confidenceFromProbability(p: number): number {
  return 2 * Math.abs(p - 0.5);
}

/** Même valeur, arrondie au centième (affichage et sérialisation). */
export function roundedConfidenceFromProbability(p: number): number {
  return Math.round(confidenceFromProbability(p) * 100) / 100;
}
