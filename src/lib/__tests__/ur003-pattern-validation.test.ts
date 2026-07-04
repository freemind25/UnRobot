/**
 * UR-003 — Pattern Validation Tests.
 *
 * Validates that all new LLM 2025-2026 patterns fire correctly
 * on AI-generated text and do not false-positive on human text.
 */
import { describe, it, expect } from "vitest";
import { FR_PATTERNS } from "../knowledge/patterns-fr";
import { EN_PATTERNS } from "../knowledge/patterns-en";

// ── Pattern counts ─────────────────────────────────────────────────

describe("UR-003 — Pattern counts", () => {
  it("FR patterns ≥ 58 (48 original + 10 LLM 2025-2026)", () => {
    expect(FR_PATTERNS.length).toBeGreaterThanOrEqual(58);
  });

  it("EN patterns ≥ 74 (59 original + 15 LLM 2025-2026)", () => {
    expect(EN_PATTERNS.length).toBeGreaterThanOrEqual(74);
  });

  it("total patterns ≥ 132", () => {
    expect(FR_PATTERNS.length + EN_PATTERNS.length).toBeGreaterThanOrEqual(132);
  });
});

// ── FR LLM 2025-2026 patterns fire on AI text ──────────────────────

describe("UR-003 — FR new patterns detection", () => {
  const FR_AI_TEXT = `
    En guise de conclusion, il ressort de cette analyse que la situation évolue rapidement.
    Au prisme des données récentes, force est de constater que les résultats sont significatifs.
    À bien des égards, en toile de fond de cette transformation, portée par les innovations technologiques,
    il convient de relever que les perspectives sont prometteuses.
    En définitive, il n'est pas dépourvu d'intérêt de souligner ces avancées.
  `;

  it("detects 'en guise de conclusion' (pattern #49)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Annonces de conclusion");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'il ressort de' (pattern #50)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Conclusion académique");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'au prisme de' (pattern #51)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Cadrage analytique");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'force est de constater' (pattern #52)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Assertion impersonnelle");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'à bien des égards' (pattern #53)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Inflation de perspective");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'en toile de fond' (pattern #54)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Cadrage de contexte");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'porté par' (pattern #55)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Cadrage dynamique");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'il convient de relever' (pattern #56)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Variantes d'annonce");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'en définitive' (pattern #57)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Marqueurs de synthèse");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'il n'est pas dépourvu de' (pattern #58)", () => {
    const p = FR_PATTERNS.find(p => p.category === "Hedging à double négation (bis)");
    expect(p).toBeDefined();
    const matches = FR_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });
});

// ── EN LLM 2025-2026 patterns fire on AI text ──────────────────────

describe("UR-003 — EN new patterns detection", () => {
  const EN_AI_TEXT = `
    Grounded in recent research, a nuanced understanding of the topic is essential.
    The evidence suggests that the approach is effective.
    In practical terms, it is critical to address these challenges.
    Beyond the surface, a compelling case can be made for reform.
    To fully appreciate the complexity, it is not unreasonable to conclude that
    at its core, in an increasingly complex world, there is a growing need to act.
    The key takeaway is that the real question remains open.
    This is particularly relevant given the current landscape.
  `;

  it("detects 'grounded in' (EN-60)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Grounding Claims");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'a nuanced understanding' (EN-61)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Nuance Claiming");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'in practical terms' (EN-62)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Practicality Filler");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'the evidence suggests' (EN-63)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Evidence Assertion");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'it is critical to' (EN-64)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Urgency Fillers");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'beyond the surface' (EN-65)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Depth Claiming");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'a compelling case' (EN-66)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Argumentation Padding");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'this is particularly relevant' (EN-67)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Relevance Assertion");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'to fully appreciate' (EN-68)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Understanding Preface");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'it is not unreasonable' (EN-69)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Double Negative Hedging");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'at its core' (EN-70)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Core-Reduction Framing");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'in an increasingly complex world' (EN-71)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Context Inflation");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'there is a growing need' (EN-72)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Need Assertion");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'key takeaway' (EN-73)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Summary Jargon");
    expect(p).toBeDefined();
    const matches = EN_AI_TEXT.match(new RegExp(p!.regex.source, p!.regex.flags));
    expect(matches).not.toBeNull();
  });

  it("detects 'the question remains' (EN-74)", () => {
    const p = EN_PATTERNS.find(p => p.category === "EN: Rhetorical Deflection");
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