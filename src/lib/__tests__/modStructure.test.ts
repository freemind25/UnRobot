import { describe, it, expect } from "vitest";
import type { AnalysisContext } from "../AnalysisModule";
import { structureModule } from "../modStructure";
import { splitSentences } from "../utils";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  return {
    sentences,
    words,
    sentenceLengths: sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length),
    wordFreq: new Map(),
    uniqueWords: new Set(words),
    textLength: text.length,
  };
}

const run = (text: string) => structureModule.execute(text, buildCtx(text));

const PARAGRAPH =
  "Cette analyse presente plusieurs observations concretes sur le sujet etudie afin de mieux comprendre les tendances actuelles du document.";

describe("structureModule", () => {
  it("returns 0 when there is no sentence", () => {
    expect(structureModule.execute("", buildCtx(""))).toEqual({ score: 0 });
  });

  it("counts ordered enumerations", () => {
    const text =
      "Premierement, nous posons le cadre. Deuxiemement, nous detaillons la methode. Enfin, nous concluons.";
    const result = run(text);

    expect(result.data?.enumerationCount).toBe(3);
    expect(result.score).toBeGreaterThan(0);
  });

  it("counts generic headers", () => {
    const text = `## Introduction\n\n${PARAGRAPH}\n\n## Avantages\n\n${PARAGRAPH}\n\n## Conclusion\n\n${PARAGRAPH}`;
    const result = run(text);

    expect(result.data?.genericHeaderCount).toBe(3);
  });

  it("measures paragraph symmetry", () => {
    const uniform = Array(4).fill(PARAGRAPH).join("\n\n");
    const irregular = [PARAGRAPH, "Court.", Array(10).fill("Un autre point important.").join(" "), PARAGRAPH].join("\n\n");

    expect(run(uniform).data?.paragraphCV).toBe(0);
    expect(run(irregular).data?.paragraphCV as number).toBeGreaterThan(0.5);
  });

  it("measures the share of connector-initial sentences", () => {
    const text = "En effet, la situation evolue. Cependant, les risques demeurent. Les acteurs attendent.";
    const result = run(text);

    expect(result.data?.connectorStartRatio).toBeCloseTo(2 / 3, 3);
  });

  it("handles Arabic enumerations and headers", () => {
    const text =
      "هذا نص عربي طويل. في هذا النص، من المهم أن نكتب. على سبيل المثال، أولاً ثم ثانياً.\n\n## مقدمة\n\n" +
      "من الجدير بالذكر أن هذا النص يستمر. ومع ذلك، تبقى الملاحظات قائمة. في الواقع، النتائج واضحة.";
    const result = run(text);

    expect(result.data?.enumerationCount as number).toBeGreaterThan(0);
    expect(result.data?.genericHeaderCount as number).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
