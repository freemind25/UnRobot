/**
 * Invariant de ponctuation du humanizer.
 *
 * Les règles de réécriture remplacent des fragments de phrase ; plusieurs
 * produisaient une ponctuation cassée (« ,, », « ,. », « .. », virgule
 * orpheline). Ce test fige l'invariant sur tout le corpus du dépôt, aux trois
 * intensités, plutôt que de dépendre de vérifications manuelles.
 */
import { describe, it, expect } from "vitest";
import { performHumanize } from "../humanizer";
import type { HumanizeIntensity } from "../humanizer";
import * as corpus from "./corpus";
import { EXTENDED_CORPUS } from "../extendedCorpus";

type Defaut = { nom: string; regex: RegExp };

const DEFAUTS: Defaut[] = [
  { nom: "virgule doublée", regex: /,\s*,/ },
  { nom: "virgule avant point", regex: /,\s*\./ },
  { nom: "point doublé", regex: /\.\.(?!\.)/ },
  // En français, l'espace précède « ; : ! ? », jamais « , » ni « . ».
  { nom: "ponctuation orpheline", regex: /(?:^|\s)[,.]/ },
];

/** Textes du corpus : constantes chaînes et tableaux d'entrées de `corpus.ts`. */
function collecterTextes(): { id: string; texte: string }[] {
  const textes: { id: string; texte: string }[] = [];

  for (const [cle, valeur] of Object.entries(corpus)) {
    if (typeof valeur === "string" && valeur.trim().length > 0) {
      textes.push({ id: `corpus:${cle}`, texte: valeur });
      continue;
    }
    if (!Array.isArray(valeur)) continue;
    valeur.forEach((entree, index) => {
      const texte =
        typeof entree === "string"
          ? entree
          : (entree as { text?: string; content?: string } | null)?.text ??
            (entree as { content?: string } | null)?.content;
      if (typeof texte === "string" && texte.trim().length > 0) {
        textes.push({ id: `corpus:${cle}[${index}]`, texte });
      }
    });
  }

  for (const entree of EXTENDED_CORPUS) {
    if (entree.text.trim().length > 0) {
      textes.push({ id: `extended:${entree.label ?? entree.id ?? textes.length}`, texte: entree.text });
    }
  }

  return textes;
}

const TEXTES = collecterTextes();
const INTENSITES: HumanizeIntensity[] = ["light", "moderate", "aggressive"];
const GRAINES = [1, 2, 3];

describe("humanizer : invariant de ponctuation sur le corpus", () => {
  it("le corpus fournit assez de textes pour être significatif", () => {
    expect(TEXTES.length).toBeGreaterThan(10);
  });

  for (const intensite of INTENSITES) {
    it(`ne produit aucune ponctuation malformée (${intensite})`, () => {
      const echecs: string[] = [];

      for (const { id, texte } of TEXTES) {
        for (const seed of GRAINES) {
          const sortie = performHumanize(texte, { intensity: intensite, mode: "naturel", seed }).humanizedText;
          for (const { nom, regex } of DEFAUTS) {
            const match = sortie.match(regex);
            if (!match) continue;
            const position = match.index ?? 0;
            const extrait = sortie.slice(Math.max(0, position - 40), position + 40).replace(/\n/g, "⏎");
            echecs.push(`${id} seed=${seed} [${nom}] …${extrait}…`);
          }
        }
      }

      expect(echecs).toEqual([]);
    });
  }
});
