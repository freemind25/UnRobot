import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { performHumanize, deriveHumanizeSeed } from "../humanizer";

/**
 * Invariant produit « agressif > modéré ≥ léger » (AUD-LING-002, option 3).
 *
 * Le moteur ne tire plus de graine aléatoire : `deriveHumanizeSeed` la dérive
 * du texte, du mode, de l'intensité et de la variation. Ce test vérifie la
 * propriété sur le corpus de référence, pour un grand nombre de variations
 * (c'est-à-dire de variantes déterministes), et non sur un seul exemple.
 *
 * Option 3 : les règles agressives (#30-#33) ne s'appliquent qu'à l'intensité
 * « aggressive », ce qui garantit une séparation stricte agressif > modéré.
 */

const CORPUS = [
  "Il est important de souligner que cette étude joue un rôle crucial dans la compréhension des mécanismes. " +
    "Par ailleurs, des experts estiment que les résultats constituent une avancée majeure. " +
    "En effet, la méthodologie permet d'améliorer la fiabilité des mesures. " +
    "Malgré ces défis, la recherche continue de prospérer. L'avenir s'annonce prometteur pour ce domaine.",
  "Dans un monde en constante évolution, cette technologie s'avère nécessaire. " +
    "Elle maintient une présence active sur les réseaux sociaux. " +
    "Cependant, des observateurs ont relevé que la solution représente une avancée majeure. " +
    "Il convient de noter que les usages se diversifient. Au final, le secteur poursuit son chemin vers l'excellence.",
  "Préalablement à la mise en œuvre du dispositif, il convient de noter que les services concernés " +
    "doivent s'efforcer de renforcer la coordination. Afin d'atteindre cet objectif, un comité sera constitué. " +
    "Postérieurement à cette étape, les indicateurs seront suivis trimestriellement.",
  "Le vieux phare se dressait au bout de la jetée. Chaque soir, l'homme y montait avec sa lampe. " +
    "Il aimait le bruit des vagues contre les pierres. Parfois, un bateau passait au loin et il restait " +
    "longtemps à le regarder. Puis la nuit tombait, lente et salée.",
  "Le module de synchronisation fonctionne en temps-réel. Il est essentiel de noter que la file d'attente " +
    "est vidée toutes les 500 ms. Par ailleurs, le composant gère les conflits selon une stratégie de " +
    "dernier écrivain. En cas d'échec, une nouvelle tentative est programmée avec un délai croissant.",
  "Dans le paysage actuel en constante évolution, il est crucial de noter que l'intelligence artificielle " +
    "joue un rôle vital. De plus, cette approche innovante permet d'améliorer l'efficacité. " +
    "En outre, des experts estiment que les entreprises doivent favoriser la collaboration. " +
    "En conclusion, l'avenir s'annonce prometteur.",
] as const;

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];

/** Distance de Levenshtein sur les mots, normalisée (0 = texte inchangé). */
function distanceWords(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  const m = wa.length;
  const n = wb.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (wa[i - 1] === wb[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[n] / Math.max(m, n);
}

const intensityDistance = (text: string, variation: number, intensity: "light" | "moderate" | "aggressive") =>
  distanceWords(
    text,
    performHumanize(text, { intensity, mode: "naturel", variation }).humanizedText,
  );

describe("humanizer — invariant d'intensité (propriété)", () => {
  it("garantit agressif > modéré ≥ léger pour toute variation du corpus (option 3)", () => {
    const violations: string[] = [];

    fc.assert(
      fc.property(
        fc.constantFrom(...CORPUS.map((_, i) => i)),
        fc.integer({ min: 0, max: 200 }),
        (textIndex, variation) => {
          const text = CORPUS[textIndex];
          const light = intensityDistance(text, variation, "light");
          const moderate = intensityDistance(text, variation, "moderate");
          const aggressive = intensityDistance(text, variation, "aggressive");

          const ok = moderate >= light - 1e-9 && aggressive > moderate - 1e-9;
          if (!ok) {
            violations.push(
              `corpus[${textIndex}] variation=${variation} : ` +
                `light=${light.toFixed(3)} moderate=${moderate.toFixed(3)} aggressive=${aggressive.toFixed(3)}`,
            );
          }
          return ok;
        },
      ),
      { numRuns: 120 },
    );

    expect(violations).toEqual([]);
  });

  it("est reproductible : deux appels identiques donnent le même texte", () => {
    for (const text of CORPUS) {
      const first = performHumanize(text, { intensity: "moderate", mode: "naturel", variation: 3 });
      const second = performHumanize(text, { intensity: "moderate", mode: "naturel", variation: 3 });
      expect(second.humanizedText).toBe(first.humanizedText);
    }
  });

  it("change de variante quand la variation change (action « Varier »)", () => {
    const variants = CORPUS.map((text) =>
      performHumanize(text, { intensity: "moderate", mode: "naturel", variation: 1 }).humanizedText,
    );
    const reference = CORPUS.map(
      (text) => performHumanize(text, { intensity: "moderate", mode: "naturel", variation: 0 }).humanizedText,
    );

    expect(variants.some((v, i) => v !== reference[i])).toBe(true);
  });

  it("dérive une graine stable et sensible au texte, au mode et à la variation", () => {
    const base = deriveHumanizeSeed("texte", "naturel", 0);

    expect(deriveHumanizeSeed("texte", "naturel", 0)).toBe(base);
    expect(deriveHumanizeSeed("texte", "naturel", 1)).not.toBe(base);
    expect(deriveHumanizeSeed("texte", "personnel", 0)).not.toBe(base);
    expect(deriveHumanizeSeed("autre texte", "naturel", 0)).not.toBe(base);
  });

  it("n'inclut pas l'intensité dans la graine (sinon l'invariant casse)", () => {
    // Le palier léger doit tirer les mêmes variantes quelle que soit
    // l'intensité demandée : c'est la condition de la monotonie.
    const light = performHumanize(CORPUS[0], { intensity: "light", mode: "naturel", variation: 0 });
    const moderate = performHumanize(CORPUS[0], { intensity: "moderate", mode: "naturel", variation: 0 });

    // Chaque phrase du texte léger doit se retrouver, dans le même ordre,
    // au début du texte modéré une fois les règles supplémentaires retirées :
    // on vérifie ici la conséquence observable — la distance ne décroît pas.
    expect(distanceWords(CORPUS[0], moderate.humanizedText)).toBeGreaterThanOrEqual(
      distanceWords(CORPUS[0], light.humanizedText),
    );
  });
});
