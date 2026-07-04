/**
 * Tests unitaires pour Transformation Replay.
 */
// @ts-nocheck

//

import { describe, it, expect } from "vitest";
import { buildTransformationReplay } from "../transformationReplay";
import type { ChangeLog } from "../humanizer";
import type { TransformationStep, TransformationReplay } from "../forensicsV2";

// ── Helpers ──────────────────────────────────────────────────────────────

const LONG_TEXT = `De plus, il est important de noter que cette technologie joue un rôle crucial dans notre société moderne.
En outre, il faut souligner que les avancées récentes ont transformé le paysage numérique.
Par conséquent, nous pouvons affirmer que l'avenir s'annonce prometteur pour ce secteur.
En revanche, certains experts estiment qu'il est essentiel de procéder à une évaluation approfondie.
Il convient également de mentionner que cette approche offre des avantages considérables pour les utilisateurs.`;

function makeChangeLog(overrides: Partial<ChangeLog>[], types?: string[]): ChangeLog[] {
  return overrides.map((o, i) => ({
    type: types?.[i] ?? "transition",
    original: o.original ?? "De plus",
    replacement: o.replacement ?? "Et puis",
    reason: o.reason ?? "Remplacement d'un connecteur mécanique",
    ...o,
  }));
}

// ── Tests ────────────────────────────────────────────────────────────────

describe("buildTransformationReplay", () => {
  it("empty changeLog produces empty steps", async () => {
    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: [],
      originalScore: 72,
      humanizedText: LONG_TEXT,
      finalScore: 72,
    });

    expect(replay.steps).toHaveLength(0);
    expect(replay.originalScore).toBe(72);
    expect(replay.finalScore).toBe(72);
    expect(replay.scoreAfterEachStep).toEqual([72]);
  });

  it("preserves original and final scores", async () => {
    const log = makeChangeLog([
      { original: "De plus", replacement: "Et puis" },
      { original: "En outre", replacement: "Surtout" },
    ]);

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 65.3,
      humanizedText: "some text",
      finalScore: 58.1,
    });

    expect(replay.originalScore).toBe(65.3);
    expect(replay.finalScore).toBe(58.1);
  });

  it("maps transition type to connector_replacement", async () => {
    const log = makeChangeLog(
      [{ original: "De plus", replacement: "Et puis" }],
      ["transition"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT.replace("De plus", "Et puis"),
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("connector_replacement");
  });

  it("maps sentence_split type to sentence_restructure", async () => {
    const log = makeChangeLog(
      [{ original: "longue phrase", replacement: "courte phrase.", reason: "Découpage" }],
      ["sentence_split"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT,
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("sentence_restructure");
  });

  it("maps formal_to_informal type to vocabulary_substitution", async () => {
    const log = makeChangeLog(
      [{ original: "nécessaire", replacement: "faut", reason: "Mot formel" }],
      ["formal_to_informal"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT,
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("vocabulary_substitution");
  });

  it("maps punctuation type to punctuation_change", async () => {
    const log = makeChangeLog(
      [{ original: ".", replacement: " !", reason: "Variation ponctuation" }],
      ["punctuation"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT,
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("punctuation_change");
  });

  it("maps interjection type to pattern_removal", async () => {
    const log = makeChangeLog(
      [{ original: "affirmer que", replacement: "bon, affirmer que", reason: "Interjection ajoutée" }],
      ["interjection"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT,
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("pattern_removal");
  });

  it("unknown type defaults to vocabulary_substitution", async () => {
    const log = makeChangeLog(
      [{ original: "x", replacement: "y", reason: "test" }],
      ["unknown_fancy_type"],
    );

    const replay = await buildTransformationReplay({
      originalText: "x est cool",
      changeLog: log,
      originalScore: 50,
      humanizedText: "y est cool",
      finalScore: 48,
    });

    expect(replay.steps[0].type).toBe("vocabulary_substitution");
  });

  it("step ordering matches changeLog ordering", async () => {
    const log: ChangeLog[] = [
      { type: "transition", original: "A", replacement: "B", reason: "first" },
      { type: "punctuation", original: "C", replacement: "D", reason: "second" },
      { type: "formal_to_informal", original: "E", replacement: "F", reason: "third" },
    ];

    const replay = await buildTransformationReplay({
      originalText: "A C E",
      changeLog: log,
      originalScore: 50,
      humanizedText: "B D F",
      finalScore: 48,
    });

    expect(replay.steps).toHaveLength(3);
    expect(replay.steps[0].step).toBe(1);
    expect(replay.steps[0].before).toBe("A");
    expect(replay.steps[0].after).toBe("B");
    expect(replay.steps[1].step).toBe(2);
    expect(replay.steps[1].before).toBe("C");
    expect(replay.steps[2].step).toBe(3);
    expect(replay.steps[2].before).toBe("E");
  });

  it("score trajectory always includes originalScore as first entry", async () => {
    const log = makeChangeLog(
      [{ original: "De plus", replacement: "Et puis" }],
      ["transition"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 72.5,
      humanizedText: LONG_TEXT.replace("De plus", "Et puis"),
      finalScore: 68.3,
    });

    expect(replay.scoreAfterEachStep[0]).toBe(72.5);
    expect(replay.scoreAfterEachStep.length).toBeGreaterThanOrEqual(2);
  });

  it("score trajectory ends with finalScore", async () => {
    const log = makeChangeLog(
      [
        { original: "De plus", replacement: "Et puis" },
        { original: "En outre", replacement: "Surtout" },
      ],
      ["transition", "transition"],
    );

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 72.5,
      humanizedText: "result",
      finalScore: 60.0,
    });

    const lastScore = replay.scoreAfterEachStep[replay.scoreAfterEachStep.length - 1];
    expect(lastScore).toBe(60.0);
  });

  it("all steps have status accepted", async () => {
    const log = makeChangeLog([
      { original: "A", replacement: "B" },
      { original: "C", replacement: "D" },
    ]);

    const replay = await buildTransformationReplay({
      originalText: "A C",
      changeLog: log,
      originalScore: 50,
      humanizedText: "B D",
      finalScore: 48,
    });

    for (const step of replay.steps) {
      expect(step.status).toBe("accepted");
    }
  });

  it("each step has explanation from changeLog reason", async () => {
    const log = makeChangeLog([
      { original: "A", replacement: "B", reason: "Raison spécifique étape 1" },
      { original: "C", replacement: "D", reason: "Raison spécifique étape 2" },
    ]);

    const replay = await buildTransformationReplay({
      originalText: "A C",
      changeLog: log,
      originalScore: 50,
      humanizedText: "B D",
      finalScore: 48,
    });

    expect(replay.steps[0].explanation).toBe("Raison spécifique étape 1");
    expect(replay.steps[1].explanation).toBe("Raison spécifique étape 2");
  });

  it("each step has expectedImpact string", async () => {
    const log = makeChangeLog([
      { original: "De plus", replacement: "Et puis", reason: "test" },
    ], ["transition"]);

    const replay = await buildTransformationReplay({
      originalText: LONG_TEXT,
      changeLog: log,
      originalScore: 50,
      humanizedText: LONG_TEXT,
      finalScore: 48,
    });

    expect(typeof replay.steps[0].expectedImpact).toBe("string");
    expect(replay.steps[0].expectedImpact.length).toBeGreaterThan(0);
  });

  it("score trajectory has correct number of analysis points for many steps", async () => {
    // Create 25 changes to test interval logic (every 10 + final)
    const log: ChangeLog[] = Array.from({ length: 25 }, (_, i) => ({
      type: "transition",
      original: `word${i}`,
      replacement: `replaced${i}`,
      reason: `Change ${i}`,
    }));

    const replay = await buildTransformationReplay({
      originalText: Array.from({ length: 25 }, (_, i) => `word${i}`).join(" "),
      changeLog: log,
      originalScore: 80,
      humanizedText: Array.from({ length: 25 }, (_, i) => `replaced${i}`).join(" "),
      finalScore: 55,
    });

    // Expected: 1 (original) + 2 (step 10, step 20) + 1 (last step = 25) = 4
    // But since last step always triggers and step 25 IS the last step, 
    // we get: original + step10 + step20 + step25(last) = 4 entries
    // The last entry gets finalScore appended if it doesn't match, so potentially 5
    expect(replay.scoreAfterEachStep.length).toBeGreaterThanOrEqual(3);
    // First entry is always original score
    expect(replay.scoreAfterEachStep[0]).toBe(80);
  });
});