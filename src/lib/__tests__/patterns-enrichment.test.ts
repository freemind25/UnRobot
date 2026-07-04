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
  it("FR_PATTERNS has at least 74 patterns (64 + 10 new)", () => {
    expect(FR_PATTERNS.length).toBeGreaterThanOrEqual(74);
  });

  it("EN_PATTERNS has at least 84 patterns (74 + 10 new)", () => {
    expect(EN_PATTERNS.length).toBeGreaterThanOrEqual(84);
  });
});

// ── 2. New FR patterns (#65-#74) regex compilation & trigger matching ─

describe("UR-003 v2 — FR new patterns compile and match triggers", () => {
  const newFR = FR_PATTERNS.slice(-10);

  const triggers: Record<string, string> = {
    "Hedging langage LLM 2025":
      "Il convient de noter que les résultats sont positifs.",
    "Avertissement IA explicite":
      "En tant que modèle de langage, je dois préciser.",
    "Conclusions pseudo-équilibrées":
      "En conclusion, il apparaît que la stratégie fonctionne.",
    "Structure binaire excessive":
      "D'une part, le budget augmente. D'autre part, les coûts aussi.",
    "Marqueurs de sophistication IA":
      "Les résultats ont augmenté de manière significative.",
    "Annonce de soulignement":
      "Il est important de souligner que ce n'est pas négligeable.",
    "Enchaînement concessif":
      "Il n'en demeure pas moins que des progrès restent à faire.",
    "Cadrage de perspective":
      "Dans cette optique, nous pouvons reconsidérer l'approche.",
    "Inflation de l'intention":
      "Afin de garantir la qualité, nous avons revu le processus.",
    "Hedging doux 2025":
      "Il est à noter que les chiffres sont encourageants.",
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
    "EN: 2025 AI Buzz Phrases":
      "We must foster a sense of belonging and drive meaningful change.",
    "EN: 2025 AI Hedging":
      "It's important to recognize that arguably, the data is clear.",
    "EN: 2025 Polished Transitions":
      "Moving forward, in an ever-evolving landscape, we must adapt.",
    "EN: 2025 Structural Markers":
      "The intersection of technology and education is at the heart of this debate.",
    "EN: 2025 Sophistication Markers":
      "This requires a multifaceted approach and a holistic understanding.",
    "EN: 2025 AI Buzz Verbs":
      "This will unlock new potential and empower teams to succeed.",
    "EN: 2025 Corporate AI Jargon":
      "We need a scalable solution that creates value for all stakeholders.",
    "EN: 2025 Emphasis Hedging":
      "It is worth emphasizing that it cannot be overstated.",
    "EN: 2025 AI Adjective Inflation":
      "This enables seamless integration with a robust framework.",
    "EN: 2025 Future Framing":
      "This lays the groundwork for future innovation.",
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
  it("registry has FR count 74 at version 2026.07.3", () => {
    const history = scientificRegistry.getPatternCountHistory();
    const frEntry = history.find(
      (e) => e.language === "fr" && e.version === "2026.07.3"
    );
    expect(frEntry).toBeDefined();
    expect(frEntry!.count).toBe(74);
  });

  it("registry has EN count 84 at version 2026.07.3", () => {
    const history = scientificRegistry.getPatternCountHistory();
    const enEntry = history.find(
      (e) => e.language === "en" && e.version === "2026.07.3"
    );
    expect(enEntry).toBeDefined();
    expect(enEntry!.count).toBe(84);
  });
});