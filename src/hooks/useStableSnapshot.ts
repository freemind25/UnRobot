import { useRef } from "react";

/**
 * Stabilise l'objet produit par `factory` : tant que tous ses champs sont
 * identiques (`Object.is`) d'un rendu au suivant, la référence précédente est
 * renvoyée, sinon la nouvelle.
 *
 * C'est une fabrique typée plutôt qu'un `useMemo` avec une liste de
 * dépendances écrite à la main : les champs de l'objet sont la seule source de
 * vérité, et les dépendances en sont dérivées ici. Un champ ajouté à la
 * fabrique est donc forcément pris en compte — aucune liste à mettre à jour,
 * donc aucun champ oubliable.
 */
export const useStableSnapshot = <T extends Record<string, unknown>>(
  factory: () => T,
): T => {
  const next = factory();
  const ref = useRef<T>(next);
  const previous = ref.current;

  const keys = Object.keys(next) as (keyof T)[];
  const unchanged =
    keys.length === Object.keys(previous).length &&
    keys.every((key) => Object.is(next[key], previous[key]));

  if (unchanged) return previous;

  ref.current = next;
  return next;
};
