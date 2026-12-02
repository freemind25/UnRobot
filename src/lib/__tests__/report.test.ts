import { describe, it, expect, afterEach, vi } from "vitest";
import type { AIAnalysisResult } from "../textAnalysis";
import type { HumanizeStats } from "../humanizer";
import {
  downloadReportJSON,
  downloadReportPDF,
  downloadScientificReport,
  downloadReportDOCX,
} from "../report";

const { toastError, toastSuccess } = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: toastError, success: toastSuccess } }));

function makeAnalysis(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    score: 72,
    humanizationScore: 40,
    burstinessScore: 30,
    transitionScore: 30,
    perfectionScore: 20,
    voiceScore: 20,
    vocabularyScore: 30,
    perplexityScore: 20,
    depthScore: 20,
    structureScore: 20,
    semanticRepetitionScore: 10,
    personalizationScore: 10,
    paraphraseScore: 10,
    styleScore: 20,
    paragraphBalanceScore: 20,
    entropyScore: 10,
    compressionRatioScore: 10,
    zipfScore: 10,
    passiveVoiceScore: 10,
    sucksScore: 20,
    patternCount: 3,
    classification: "human",
    classificationLabel: "Humain",
    humanizationDetection: null,
    forensics: null,
    details: [
      {
        metricId: "burstinessScore",
        category: "Variation",
        issue: "Phrases trop régulières",
        severity: "high",
        impact: "high",
        suggestions: ["Varier les longueurs"],
        examples: [{ before: "Court.", after: "Un peu plus long." }],
      },
    ],
    styleFingerprint: {
      sentenceLength: 12,
      vocabularyDensity: 0.4,
      connectorRate: 0.1,
      repetitionRate: 0.2,
      complexity: 0.5,
      personalMarkers: 0.3,
    },
    ...overrides,
  } as unknown as AIAnalysisResult;
}

function makeHumanize(overrides: Partial<HumanizeStats> = {}): HumanizeStats {
  return {
    humanizedText: "Un texte de test. Il contient deux phrases.",
    changeLog: [],
    scoreBefore: 72,
    scoreAfter: 40,
    mode: "naturel",
    intensity: "moderate",
    passes: 2,
    modificationsCount: 5,
    wordDelta: -3,
    semanticFidelity: 98,
    fiveGramBreakage: 2,
    zipPyEntropy: 6.2,
    humanScoreTriColor: "hybride",
    ...overrides,
  };
}

const data = (analysis: AIAnalysisResult | null, humanize: HumanizeStats | null = null) => ({
  generatedAt: "2026-01-01T00:00:00.000Z",
  text: "Un texte de test. Il contient deux phrases.",
  analysis,
  humanize,
});

function stubDownloads() {
  const createObjectURL = vi.fn((_blob: Blob) => "blob:report");
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return { createObjectURL, click };
}

/** Stub window.open and return the HTML written to the popup. */
function capturePrint() {
  const write = vi.fn();
  const open = vi.spyOn(window, "open").mockReturnValue({
    document: { open: vi.fn(), write, close: vi.fn() },
  } as unknown as Window);
  const html = () => write.mock.calls[0][0] as string;
  return { open, write, html };
}

afterEach(() => {
  vi.restoreAllMocks();
  toastError.mockClear();
  toastSuccess.mockClear();
});

describe("report", () => {
  it("downloads the JSON report", () => {
    const { createObjectURL, click } = stubDownloads();

    downloadReportJSON(data(makeAnalysis()));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("signs the PDF verdict by score band", () => {
    const { write, html } = capturePrint();

    downloadReportPDF(data(makeAnalysis({ score: 72 })));
    expect(html()).toContain("caractéristiques compatibles avec une génération IA");

    downloadReportPDF(data(makeAnalysis({ score: 50 })));
    expect(write.mock.calls[1][0]).toContain("partiellement compatibles");

    downloadReportPDF(data(makeAnalysis({ score: 10 })));
    expect(write.mock.calls[2][0]).toContain("caractéristiques d'écriture humaine");
  });

  it("renders the before/after delta for every sign", () => {
    const { write } = capturePrint();

    downloadReportPDF(data(makeAnalysis(), makeHumanize({ scoreBefore: 40, scoreAfter: 72, wordDelta: 4 })));
    expect(write.mock.calls[0][0]).toContain("-32 pts");
    expect(write.mock.calls[0][0]).toContain("+4");

    downloadReportPDF(data(makeAnalysis(), makeHumanize({ scoreBefore: 60, scoreAfter: 40 })));
    expect(write.mock.calls[1][0]).toContain("+20 pts");

    downloadReportPDF(data(makeAnalysis(), makeHumanize({ scoreBefore: 50, scoreAfter: 50 })));
    expect(write.mock.calls[2][0]).toContain("0 pts");
  });

  it("prints a PDF report without analysis", () => {
    const { write } = capturePrint();

    downloadReportPDF(data(null));

    expect(write).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("warns when the PDF popup is blocked", () => {
    vi.spyOn(window, "open").mockReturnValue(null);

    downloadReportPDF(data(makeAnalysis(), makeHumanize()));

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("reports the absence of fixes and the singular pattern count", () => {
    const { write, html } = capturePrint();

    downloadReportPDF(data(makeAnalysis({ details: [], patternCount: 1 })));

    expect(html()).toContain("Aucune suggestion de correction.");
    expect(html()).not.toContain("Détails par catégorie");
    expect(html()).toContain("1 motif IA détecté");
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("renders a forensic fix without examples", () => {
    const analysis = makeAnalysis({
      details: [],
      forensics: {
        triggered: [
          { id: "inconnu", label: "Indicateur", category: "Forensique", description: "Description", value: 90 },
        ],
      } as unknown as AIAnalysisResult["forensics"],
    });
    const { html } = capturePrint();

    downloadReportPDF(data(analysis));

    expect(html()).toContain("Indicateur");
    expect(html()).not.toContain("Aucune suggestion de correction.");
  });

  it("renders a detail without suggestions", () => {
    const analysis = makeAnalysis({
      patternCount: 1,
      details: [
        {
          metricId: "burstinessScore",
          category: "Burstiness",
          issue: "Rythme monotone",
          severity: "medium",
        },
      ],
    });
    const { html } = capturePrint();

    downloadReportPDF(data(analysis));

    expect(html()).toContain("Rythme monotone");
    expect(html()).not.toContain('<span class="sugg-tag">');
  });

  it("refuses the scientific report without analysis", () => {
    const open = vi.spyOn(window, "open");

    downloadScientificReport(data(null));

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it("prints the scientific report", () => {
    const { html } = capturePrint();

    downloadScientificReport(data(makeAnalysis(), makeHumanize()));

    expect(html()).toContain("<!DOCTYPE html>");
    expect(html()).toContain("mots");
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("warns when the scientific report popup is blocked", () => {
    vi.spyOn(window, "open").mockReturnValue(null);

    downloadScientificReport(data(makeAnalysis(), makeHumanize()));

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("downloads the DOCX report with analysis and humanization", () => {
    const { createObjectURL, click } = stubDownloads();

    downloadReportDOCX(data(makeAnalysis(), makeHumanize()));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(createObjectURL.mock.calls[0][0].type).toContain("wordprocessingml");
  });

  it("downloads the DOCX report without analysis", () => {
    const { createObjectURL, click } = stubDownloads();

    downloadReportDOCX(data(null));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });
});
