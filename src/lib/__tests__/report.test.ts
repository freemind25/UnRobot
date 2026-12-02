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

function makeHumanize(): HumanizeStats {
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
  const revokeObjectURL = vi.fn();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return { createObjectURL, revokeObjectURL, click };
}

function stubPopup(document: { open: ReturnType<typeof vi.fn>; write: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> }) {
  return vi.spyOn(window, "open").mockReturnValue({ document } as unknown as Window);
}

afterEach(() => {
  vi.restoreAllMocks();
  toastError.mockClear();
  toastSuccess.mockClear();
});

describe("report", () => {
  it("downloads the JSON report", () => {
    const { createObjectURL, click, revokeObjectURL } = stubDownloads();

    downloadReportJSON(data(makeAnalysis()));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:report");
  });

  it("warns when the PDF popup is blocked", () => {
    vi.spyOn(window, "open").mockReturnValue(null);

    downloadReportPDF(data(makeAnalysis(), makeHumanize()));

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("prints the PDF report", () => {
    const write = vi.fn();
    stubPopup({ open: vi.fn(), write, close: vi.fn() });

    downloadReportPDF(data(makeAnalysis(), makeHumanize()));

    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0]).toContain("72");
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("prints a PDF report without analysis", () => {
    const write = vi.fn();
    stubPopup({ open: vi.fn(), write, close: vi.fn() });

    downloadReportPDF(data(null));

    expect(write).toHaveBeenCalledTimes(1);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it("refuses the scientific report without analysis", () => {
    const open = vi.spyOn(window, "open");

    downloadScientificReport(data(null));

    expect(toastError).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it("downloads the DOCX report with analysis and humanization", () => {
    const { createObjectURL, click } = stubDownloads();

    downloadReportDOCX(data(makeAnalysis(), makeHumanize()));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toContain("wordprocessingml");
  });

  it("downloads the DOCX report without analysis", () => {
    const { createObjectURL, click } = stubDownloads();

    downloadReportDOCX(data(null));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });
});
