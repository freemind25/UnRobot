import { describe, it, expect, vi } from "vitest";
import { analyzeText } from "../textAnalysis";
import { exportReportMarkdown, downloadMarkdownReport } from "../markdownReport";

const { downloadBlob } = vi.hoisted(() => ({ downloadBlob: vi.fn() }));

vi.mock("../utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils")>();
  return { ...actual, downloadBlob };
});

const TEXT =
  "Il est important de noter que cette approche permet de maximiser les resultats tout en minimisant les couts. " +
  "De plus, cette methode est efficace. En effet, les resultats montrent une amelioration significative.";

const analysis = analyzeText(TEXT);

function withAnalysis(patch: Partial<typeof analysis>) {
  return { ...analysis, ...patch };
}

describe("exportReportMarkdown", () => {
  it("renders the main sections", () => {
    const md = exportReportMarkdown(analysis, TEXT);

    expect(md).toContain("# Rapport scientifique");
    expect(md).toContain("## Résumé exécutif");
    expect(md).toContain("## Scores globaux");
    expect(md).toContain("## Empreinte de style");
    expect(md).toContain("## Annexe");
  });

  it("selects the verdict from the score", () => {
    expect(exportReportMarkdown(withAnalysis({ score: 80 }), TEXT)).toContain("Probablement généré par IA");
    expect(exportReportMarkdown(withAnalysis({ score: 50 }), TEXT)).toContain("Partiellement compatible");
    expect(exportReportMarkdown(withAnalysis({ score: 10 }), TEXT)).toContain("Compatible avec une écriture humaine");
  });

  it("renders forensics only when indicators exist", () => {
    const withForensics = withAnalysis({
      forensics: { ...analysis.forensics!, triggered: [] },
    });
    expect(exportReportMarkdown(withForensics, TEXT)).toContain("Analyse forensique");
    expect(exportReportMarkdown(withForensics, TEXT)).not.toContain("Indicateurs déclenchés");
  });

  it("renders a humanization detection table", () => {
    const md = exportReportMarkdown(withAnalysis({ humanizationDetection: analysis.humanizationDetection }), TEXT);

    expect(md).toContain("Détection d'humanisation");
    expect(md).toContain("AWPA-39");
  });

  it("maps every issue severity", () => {
    const details = [
      { ...analysis.details[0], severity: "high" as const },
      { ...analysis.details[0], severity: "medium" as const },
      { ...analysis.details[0], severity: "low" as const },
    ];
    const md = exportReportMarkdown(withAnalysis({ details }), TEXT);

    expect(md).toContain("Critique");
    expect(md).toContain("Modéré");
    expect(md).toContain("Mineur");
  });

  it("lists recommendations with and without expected gain", () => {
    const details = [
      { ...analysis.details[0], recommendation: "Reformuler.", expectedGain: "+3 pts" },
      { ...analysis.details[0], recommendation: "Simplifier.", expectedGain: undefined },
    ];
    const md = exportReportMarkdown(withAnalysis({ details }), TEXT);

    expect(md).toContain("Gain attendu : +3 pts");
    expect(md).toContain("Simplifier.");
  });

  it("renders each humanization delta sign", () => {
    const base = {
      scoreBefore: 50,
      scoreAfter: 40,
      mode: "standard",
      intensity: "medium",
      passes: 1,
      modificationsCount: 2,
      humanScoreTriColor: "green",
      semanticFidelity: 90,
      zipPyEntropy: 50,
      wordDelta: 2,
      fiveGramBreakage: 1,
    } as never;

    const worse = exportReportMarkdown(analysis, TEXT, { ...(base as object), scoreBefore: 40, scoreAfter: 80 } as never);
    const better = exportReportMarkdown(analysis, TEXT, base);
    const same = exportReportMarkdown(analysis, TEXT, { ...(base as object), scoreBefore: 50, scoreAfter: 50 } as never);

    expect(worse).toContain("-40 pts");
    expect(better).toContain("+10 pts");
    expect(same).toContain("| Delta | 0 |");
  });

  it("detects a mixed French/English text", () => {
    const md = exportReportMarkdown(analysis, "le chat is here and the dog est la");

    expect(md).toContain("Langue : MIXTE");
  });
});

describe("downloadMarkdownReport", () => {
  it("downloads the generated markdown", () => {
    downloadMarkdownReport(analysis, TEXT);

    expect(downloadBlob).toHaveBeenCalledTimes(1);
    const [blob, filename] = downloadBlob.mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(filename).toMatch(/^rapport-scientifique-unrobot-\d+\.md$/);
  });
});
