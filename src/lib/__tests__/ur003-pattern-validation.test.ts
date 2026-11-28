/**
 * UR-003 — Pattern Validation Tests.
 *
 * Validates that LIC patterns fire correctly
 * on AI-generated text and do not false-positive on human text.
 */
import { describe, it, expect } from "vitest";
import { FR_PATTERNS } from "../knowledge/patterns-fr";
import { EN_PATTERNS } from "../knowledge/patterns-en";

// ── Pattern counts ─────────────────────────────────────────────────

describe("UR-003 — Pattern counts", () => {
  it("FR patterns ≥ 33", () => {
    expect(FR_PATTERNS.length).toBeGreaterThanOrEqual(33);
  });

  it("EN patterns ≥ 37", () => {
    expect(EN_PATTERNS.length).toBeGreaterThanOrEqual(37);
  });

  it("total patterns ≥ 70", () => {
    expect(FR_PATTERNS.length + EN_PATTERNS.length).toBeGreaterThanOrEqual(70);
  });
});

// ── FR patterns fire on AI text ──────────────────────────────────────

describe("UR-003 — FR pattern detection", () => {
  const FR_AI_TEXT = `
    Il convient de mettre en lumière les résultats significatifs et renforcer les perspectives durablement.
    Soulignant l'importance de cette approche, mettant en évidence les résultats et illustrant les progrès réalisés.
    Beaucoup de gens pensent que de nombreuses études montrent des améliorations significatives.
    Il semblerait que les résultats soient potentiellement encourageants pour l'avenir.
    Afin d'atteindre cet objectif, il convient de noter que les perspectives sont prometteuses.
  `;

  it("detects 'mettre en lumière' (Vocabulaire IA)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Vocabulaire IA");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'soulignant' (Gérondifs superficiels)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Gérondifs superficiels");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'beaucoup de gens pensent' (Langage vague)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Langage vague");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'il semblerait' (Langage hésitant)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Langage hésitant");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'afin d'atteindre cet objectif' (Locutions de remplissage)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Locutions de remplissage");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });
});

// ── EN patterns fire on AI text ──────────────────────────────────────

describe("UR-003 — EN pattern detection", () => {
  const EN_AI_TEXT = `
    We should delve into the details of this topic to understand the nuances.
    The results form a rich tapestry of interconnected ideas and a symphony of insights.
    This is of paramount importance for the organization's future strategy.
    In an era where technology shapes our lives, we must adapt accordingly.
    In conclusion, to sum up, as we have seen, the evidence is clear.
    Both cats and dogs are popular pets, and both birds and fish are kept as companions.
  `;

  it("detects 'delve into' (EN: Overused AI Phrases)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Overused AI Phrases");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'rich tapestry' (EN: Overblown Metaphors)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Overblown Metaphors");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'paramount importance' (EN: Vocab IA EN)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Vocab IA EN");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'in an era where' (EN: Cliché Openings)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Cliché Openings");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'in conclusion, to sum up' (EN: Formulaic Endings)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Formulaic Endings");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'both...and...both...and' (EN: Structural Patterns)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Structural Patterns");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });
});

// ── No false positives on human text ────────────────────────────────

describe("UR-003 — No false positives on human text", () => {
  const FR_HUMAN = "J'ai vu ce film hier. Il était pas mal, un peu long par contre. On a mangé après au resto du coin.";
  const EN_HUMAN = "I saw that movie yesterday. It was pretty good, kinda long though. We grabbed food after at the place down the street.";

  it("FR human text triggers 0-2 patterns max", () => {
    let totalMatches = 0;
    for (const p of FR_PATTERNS) {
      const matches = FR_HUMAN.match(new RegExp(p.regex.source, p.regex.flags));
      if (matches) totalMatches += matches.length;
    }
    expect(totalMatches).toBeLessThanOrEqual(2);
  });

  it("EN human text triggers 0-2 patterns max", () => {
    let totalMatches = 0;
    for (const p of EN_PATTERNS) {
      const matches = EN_HUMAN.match(new RegExp(p.regex.source, p.regex.flags));
      if (matches) totalMatches += matches.length;
    }
    expect(totalMatches).toBeLessThanOrEqual(2);
  });
});

// ── All patterns have required fields ───────────────────────────────

describe("UR-003 — Pattern integrity", () => {
  it("every FR pattern has category, severity, points, regex, issue, suggestion", () => {
    for (let i = 0; i < FR_PATTERNS.length; i++) {
      const p = FR_PATTERNS[i];
      expect(p.category, `FR pattern #${i} missing category`).toBeTruthy();
      expect(["low", "medium", "high"]).toContain(p.severity);
      expect(p.points, `FR pattern #${i} missing points`).toBeGreaterThan(0);
      expect(p.regex, `FR pattern #${i} missing regex`).toBeInstanceOf(RegExp);
      expect(p.issue, `FR pattern #${i} missing issue`).toBeTruthy();
      expect(p.suggestion, `FR pattern #${i} missing suggestion`).toBeTruthy();
    }
  });

  it("every EN pattern has category, severity, points, regex, issue, suggestion", () => {
    for (let i = 0; i < EN_PATTERNS.length; i++) {
      const p = EN_PATTERNS[i];
      expect(p.category, `EN pattern #${i} missing category`).toBeTruthy();
      expect(["low", "medium", "high"]).toContain(p.severity);
      expect(p.points, `EN pattern #${i} missing points`).toBeGreaterThan(0);
      expect(p.regex, `EN pattern #${i} missing regex`).toBeInstanceOf(RegExp);
      expect(p.issue, `EN pattern #${i} missing issue`).toBeTruthy();
      expect(p.suggestion, `EN pattern #${i} missing suggestion`).toBeTruthy();
    }
  });
});