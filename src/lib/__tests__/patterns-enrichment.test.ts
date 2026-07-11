/**
 * UR-003 v2 — Pattern Enrichment Validation Tests.
 *
 * Validates the 10 new FR patterns (#65-#74) and 10 new EN patterns (#75-#84)
 * added for LLM 2025-2026 era detection.
 */
import { describe, it, expect } from "vitest";
import { FR_PATTERNS } from "../knowledge/patterns-fr";
import { EN_PATTERNS } from "../knowledge/patterns-en";
import { scientificRegistry } from "../scientificRegistry";

// ── 1. Pattern count thresholds ───────────────────────────────────

describe("UR-003 v2 — Enriched pattern counts", () => {
  it("FR_PATTERNS has at least 33 patterns", () => {
    expect(FR_PATTERNS.length).toBeGreaterThanOrEqual(33);
  });

  it("EN_PATTERNS has at least 37 patterns", () => {
    expect(EN_PATTERNS.length).toBeGreaterThanOrEqual(37);
  });
});

// ── 2. New FR patterns (#65-#74) regex compilation & trigger matching ─

describe("UR-003 v2 — FR new patterns compile and match triggers", () => {
  const newFR = FR_PATTERNS.slice(-10);

  const triggers: Record<string, string> = {
    "Construction corrélative":
      "This isn't just another framework — it's a paradigm shift.",
    "Langage hésitant":
      "Il semblerait que les résultats soient potentiellement significatifs.",
    "Adoucisseurs":
      "En fait, tout simplement, il convient de relever les points suivants.",
    "Voix passive":
      "The report was written by the team and was reviewed by experts.",
    "Phrases rhétoriques interdites":
      "Let that sink in. Now more than ever, the best part is clear.",
    "Ouvertures interdites":
      "In the ever-evolving landscape of technology, gone are the days.",
    "Jargon corporate":
      "We are leveraging synergies across the ecosystem.",
    "Langage vague":
      "Many people think that various studies show significant improvements.",
    "Atténuation excessive":
      "Il est possible que nous pourrions potentiellement avancer dans cette direction.",
    "Locutions de remplissage":
      "Afin d'atteindre cet objectif, il convient de noter qu'à l'heure actuelle les résultats sont encourageants.",
  };

  for (const pattern of newFR) {
    it(`FR pattern "${pattern.category}" — regex compiles and matches trigger`, () => {
      // Verify regex compiles
      expect(pattern.regex).toBeInstanceOf(RegExp);
      expect(pattern.regex.flags).toContain("g");
      expect(pattern.regex.flags).toContain("i");

      // Verify it matches the expected trigger
      const trigger = triggers[pattern.category];
      expect(trigger, `No trigger defined for category "${pattern.category}"`).toBeDefined();
      const matches = trigger.match(new RegExp(pattern.regex.source, pattern.regex.flags));
      expect(matches, `Pattern "${pattern.category}" did not match trigger: "${trigger}"`).not.toBeNull();
      expect(matches!.length).toBeGreaterThanOrEqual(1);
    });
  }
});

// ── 3. New EN patterns (#75-#84) regex compilation & trigger matching ─

describe("UR-003 v2 — EN new patterns compile and match triggers", () => {
  const newEN = EN_PATTERNS.slice(-10);

  const triggers: Record<string, string> = {
    "EN: Corporate Jargon":
      "We need a robust and scalable solution for our ecosystem.",
    "EN: Overblown Metaphors":
      "This approach embodies a transformative shift in thinking.",
    "EN: Structural Patterns":
      "Not only does this improve results, but it also enhances quality.",
    "Structure énumérative":
      "Premièrement, il faut considérer l'impact. Deuxièmement, les coûts doivent être analysés. Troisièmement, les bénéfices sont clairs.",
    "Phrases génériques IA":
      "Cette approche innovante permet de répondre aux enjeux majeurs avec une solution pertinente.",
    "Connecteurs à fort risque":
      "En outre, cette approche permet d'atteindre les objectifs. Il convient de noter que les résultats sont significatifs.",
    "Paraphrase IA":
      "Cela contribue à optimiser les processus et permet d'améliorer la qualité. Le système robotisé contribue à optimiser les résultats.",
    "Absence de personnalisation":
      "Cette technologie transforme les entreprises. Ces outils permettent d'améliorer les résultats.",
    "Formulations prévisibles":
      "L'intelligence artificielle joue un rôle important dans cette transformation. Dans le cadre de cette évolution, les résultats sont significatifs.",
  };

  for (const pattern of newEN) {
    it(`EN pattern "${pattern.category}" — regex compiles and matches trigger`, () => {
      // Verify regex compiles
      expect(pattern.regex).toBeInstanceOf(RegExp);
      expect(pattern.regex.flags).toContain("g");
      expect(pattern.regex.flags).toContain("i");

      // Verify it matches the expected trigger
      const trigger = triggers[pattern.category];
      expect(trigger, `No trigger defined for category "${pattern.category}"`).toBeDefined();
      const matches = trigger.match(new RegExp(pattern.regex.source, pattern.regex.flags));
      expect(matches, `Pattern "${pattern.category}" did not match trigger: "${trigger}"`).not.toBeNull();
      expect(matches!.length).toBeGreaterThanOrEqual(1);
    });
  }
});

// ── 4. New patterns don't false-positive on human text ────────────

describe("UR-003 v2 — No false positives on human text (new patterns only)", () => {
  const newFR = FR_PATTERNS.slice(-10);
  const newEN = EN_PATTERNS.slice(-10);

  const FR_HUMAN = `J'ai passé l'après-midi au parc avec Sophie. On a pris un café au bar de la place et discuté de son nouveau boulot. Les enfants jouaient au ballon pas loin. En rentrant, j'ai croisé Marc qui m'a dit que la réunion de demain était annulée. Du coup, je vais pouvoir dormir un peu plus longtemps.`;

  const EN_HUMAN = `I spent the afternoon at the park with Jake. We grabbed coffee at that new place on 5th and talked about his new job. Kids were playing soccer nearby. On my way home I ran into Sarah who said tomorrow's meeting got cancelled, so I can actually sleep in for once.`;

  it("new FR patterns trigger < 3 matches on human French text", () => {
    let totalMatches = 0;
    for (const p of newFR) {
      const matches = FR_HUMAN.match(new RegExp(p.regex.source, p.regex.flags));
      if (matches) totalMatches += matches.length;
    }
    expect(totalMatches).toBeLessThan(3);
  });

  it("new EN patterns trigger < 3 matches on human English text", () => {
    let totalMatches = 0;
    for (const p of newEN) {
      const matches = EN_HUMAN.match(new RegExp(p.regex.source, p.regex.flags));
      if (matches) totalMatches += matches.length;
    }
    expect(totalMatches).toBeLessThan(3);
  });
});

// ── 5. Scientific registry pattern counts updated ─────────────────

describe("UR-003 v2 — Scientific registry updated", () => {
  it("registry has FR count at version 2026.07.2", () => {
    const history = scientificRegistry.getPatternCountHistory();
    const frEntry = history.find(
      (e) => e.language === "fr" && e.version === "2026.07.2"
    );
    expect(frEntry).toBeDefined();
    expect(frEntry!.count).toBe(145);
  });

  it("registry has EN count at version 2026.07.2", () => {
    const history = scientificRegistry.getPatternCountHistory();
    const enEntry = history.find(
      (e) => e.language === "en" && e.version === "2026.07.2"
    );
    expect(enEntry).toBeDefined();
    expect(enEntry!.count).toBe(102);
  });
});