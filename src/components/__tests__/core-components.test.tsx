import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AIAnalysis } from "@/components/TextCleaner/AIAnalysis";
import { ActionBar } from "@/components/TextCleaner/ActionBar";
import { TextEditor } from "@/components/TextCleaner/TextEditor";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n";

// ─── Types (mirrored to avoid deep imports that pull in onnxruntime) ───

type TextClassification = "human" | "ai" | "indeterminate" | "insufficient";

interface StyleFingerprint {
  sentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  repetitionRate: number;
  complexity: number;
  personalMarkers: number;
}

interface ChecklistItem {
  label: string;
  passed: boolean;
}

interface AnalysisDetail {
  category: string;
  issue: string;
  severity: "low" | "medium" | "high";
  suggestions?: string[];
}

interface HumanizationDetection {
  humanizationProbability: number;
  classification: TextClassification;
  classificationLabel: string;
  syntacticVariationScore: number;
  lexicalDiversityScore: number;
  sentenceRhythmScore: number;
  paragraphVarianceScore: number;
  aiPhraseDensity: number;
  connectorOveruseScore: number;
  semanticPreservationScore: number;
  toneVariationScore: number;
  personalMarkerScore: number;
  humanNuanceScore: number;
  structureRandomnessScore: number;
  humanizationLikelihood: number;
}

interface AIAnalysisResult {
  score: number;
  perplexityScore: number;
  burstinessScore: number;
  transitionScore: number;
  perfectionScore: number;
  voiceScore: number;
  vocabularyScore: number;
  depthScore: number;
  structureScore: number;
  semanticRepetitionScore: number;
  personalizationScore: number;
  paraphraseScore: number;
  styleScore: number;
  paragraphBalanceScore: number;
  entropyScore: number;
  compressionRatioScore: number;
  zipfScore: number;
  passiveVoiceScore: number;
  humanizationScore: number;
  sucksScore: number;
  patternCount: number;
  checklist: ChecklistItem[];
  details: AnalysisDetail[];
  styleFingerprint: StyleFingerprint;
  forensicsScore: number;
  forensics: null;
  classification: TextClassification;
  classificationLabel: string;
  humanizationDetection: HumanizationDetection | null;
}

// ─── Factory for mock analysis results ────────────────────────────────
// Use unique scores (1–18) for each metric so no two ScoreBars share the same %

function createMockResult(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    score: 75,
    perplexityScore: 1,
    burstinessScore: 2,
    transitionScore: 3,
    perfectionScore: 4,
    voiceScore: 5,
    vocabularyScore: 6,
    depthScore: 7,
    structureScore: 8,
    semanticRepetitionScore: 9,
    personalizationScore: 10,
    paraphraseScore: 11,
    styleScore: 12,
    paragraphBalanceScore: 13,
    entropyScore: 14,
    compressionRatioScore: 15,
    zipfScore: 16,
    passiveVoiceScore: 17,
    humanizationScore: 18,
    sucksScore: 19,
    patternCount: 3,
    checklist: [
      { label: "Longueur suffisante", passed: true },
      { label: "Pas de répétitions excessives", passed: false },
    ],
    details: [
      { category: "Burstiness", issue: "Phrases trop régulières", severity: "high", suggestions: ["Varier les longueurs"] },
    ],
    styleFingerprint: {
      sentenceLength: 18,
      vocabularyDensity: 0.5,
      connectorRate: 0.12,
      repetitionRate: 0.08,
      complexity: 0.45,
      personalMarkers: 2,
    },
    forensicsScore: 0,
    forensics: null,
    classification: "ai",
    classificationLabel: "Texte probablement généré par IA",
    humanizationDetection: null,
    gptZero: null,
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════════════════
//  1. AIAnalysis
// ═══════════════════════════════════════════════════════════════════════

describe("AIAnalysis", () => {
  const renderAIAnalysis = (props: React.ComponentProps<typeof AIAnalysis>) =>
    render(<I18nProvider><AIAnalysis {...props} /></I18nProvider>);

  it("renders without crashing with a valid result", () => {
    const result = createMockResult();
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getByRole("region", { name: /analyse ia/i })).toBeInTheDocument();
  });

  it("returns null when result is null", () => {
    const { container } = renderAIAnalysis({ result: null, isAnalyzing: false });
    expect(container.innerHTML).toBe("");
  });

  it("returns null when result has score 0", () => {
    const result = createMockResult({ score: 0 });
    const { container } = renderAIAnalysis({ result, isAnalyzing: false });
    expect(container.innerHTML).toBe("");
  });

  it("shows skeleton when isAnalyzing is true", () => {
    renderAIAnalysis({ result: null, isAnalyzing: true });
    const skeletonContainer = document.querySelector(".animate-pulse");
    expect(skeletonContainer).toBeInTheDocument();
  });

  // ── Classification badges ──

  it("shows 'Humain' badge for human classification", () => {
    const result = createMockResult({
      classification: "human",
      score: 15,
      classificationLabel: "Texte probablement écrit par un humain",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    // getAllByText because the badge label also appears in the classification area
    const badges = screen.getAllByText("Humain");
    expect(badges.length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'IA probable' badge for ai classification", () => {
    const result = createMockResult({
      classification: "ai",
      score: 85,
      classificationLabel: "Texte probablement généré par IA",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    const badges = screen.getAllByText("IA probable");
    expect(badges.length).toBeGreaterThanOrEqual(1);
  });

  it("shows 'Indéterminé' badge for indeterminate classification", () => {
    const result = createMockResult({
      classification: "indeterminate",
      score: 50,
      classificationLabel: "Analyse non concluante",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getByText("Indéterminé")).toBeInTheDocument();
  });

  it("shows 'Analyse insuffisante' badge for insufficient classification", () => {
    const result = createMockResult({
      classification: "insufficient",
      score: 50,
      classificationLabel: "Texte trop court pour une analyse fiable",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getByText("Analyse insuffisante")).toBeInTheDocument();
  });

  // ── Score bar visibility ──

  it("shows the big score number for human classification", () => {
    const result = createMockResult({
      classification: "human",
      score: 15,
      classificationLabel: "Humain",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    // The big score display is accompanied by "Score de détection" text
    expect(screen.getByText("Score de détection")).toBeInTheDocument();
    // The big score div (text-3xl) should contain the score
    const bigScore = document.querySelector(".text-3xl.font-bold:not(.font-machine)");
    expect(bigScore).toBeInTheDocument();
    expect(bigScore!.textContent).toContain("15");
  });

  it("shows the big score number for ai classification", () => {
    const result = createMockResult({
      classification: "ai",
      score: 85,
      classificationLabel: "IA",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getByText("85%")).toBeInTheDocument();
  });

  it("hides the score bar and big score for indeterminate classification", () => {
    const result = createMockResult({
      classification: "indeterminate",
      score: 50,
      classificationLabel: "Indéterminé",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    // The "Score de détection" label (next to big score) should NOT appear
    expect(screen.queryByText("Score de détection")).not.toBeInTheDocument();
    // The overall h-2 progress bar should also be hidden
    const progressBar = document.querySelector(".h-2.bg-secondary");
    expect(progressBar).not.toBeInTheDocument();
    // The classification badge should still be visible
    expect(screen.getAllByText("Indéterminé").length).toBeGreaterThanOrEqual(1);
  });

  it("hides the score bar and big score for insufficient classification", () => {
    const result = createMockResult({
      classification: "insufficient",
      score: 50,
      classificationLabel: "Insuffisant",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.queryByText("Score de détection")).not.toBeInTheDocument();
    const progressBar = document.querySelector(".h-2.bg-secondary");
    expect(progressBar).not.toBeInTheDocument();
    expect(screen.getByText("Analyse insuffisante")).toBeInTheDocument();
  });

  // ── Classification label display ──

  it("displays the classification label from the result", () => {
    const result = createMockResult({
      classification: "ai",
      classificationLabel: "Custom label for test",
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    // classificationLabel appears in the badge area — use getAllByText since it also
    // appears in the humanizationDetection section when present
    const labels = screen.getAllByText("Custom label for test");
    expect(labels.length).toBeGreaterThanOrEqual(1);
  });

  it("displays checklist items when present", () => {
    const result = createMockResult({
      checklist: [
        { label: "Test check passed", passed: true },
        { label: "Test check failed", passed: false },
      ],
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getByText("Test check passed")).toBeInTheDocument();
    expect(screen.getByText("Test check failed")).toBeInTheDocument();
  });

  it("displays evidence details when present", () => {
    const result = createMockResult({
      details: [
        { category: "Repetitions", issue: "Too many repeated phrases", severity: "high", suggestions: ["Use synonyms"] },
      ],
    });
    renderAIAnalysis({ result, isAnalyzing: false });
    expect(screen.getAllByText("Repetitions")).toHaveLength(2);
    expect(screen.getAllByText("Too many repeated phrases")).toHaveLength(2);
    // La suggestion apparaît 2× (résumé exécutif + détail) → getAllByText
    expect(screen.getAllByText("Use synonyms").length).toBeGreaterThanOrEqual(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  2. ActionBar  (wrapped in TooltipProvider since buttons use Tooltip)
// ═══════════════════════════════════════════════════════════════════════

function renderActionBar(props: React.ComponentProps<typeof ActionBar>) {
  return render(
    <I18nProvider>
      <TooltipProvider>
        <ActionBar {...props} />
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe("ActionBar", () => {
  const defaultProps = {
    onClean: vi.fn(),
    onHumanize: vi.fn(),
    onDownload: vi.fn(),
    onClear: vi.fn(),
    onCopy: vi.fn(),
    onAnalyze: vi.fn(),
    onUndo: vi.fn(),
    hasText: true,
    isCleaned: false,
    isHumanized: false,
    isCopied: false,
    isProcessing: false,
    isHumanizing: false,
    isAnalyzing: false,
    canUndo: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all action buttons", () => {
    renderActionBar(defaultProps);
    expect(screen.getByLabelText("Nettoyer le texte")).toBeInTheDocument();
    expect(screen.getByLabelText("Humaniser")).toBeInTheDocument();
    expect(screen.getByLabelText("Analyser IA")).toBeInTheDocument();
    expect(screen.getByLabelText("Télécharger")).toBeInTheDocument();
    expect(screen.getByLabelText("Copier")).toBeInTheDocument();
    expect(screen.getByLabelText("Effacer")).toBeInTheDocument();
    expect(screen.getByLabelText("Annuler")).toBeInTheDocument();
  });

  it("disables all text-dependent buttons when hasText is false", () => {
    renderActionBar({ ...defaultProps, hasText: false });
    expect(screen.getByLabelText("Nettoyer le texte")).toBeDisabled();
    expect(screen.getByLabelText("Humaniser")).toBeDisabled();
    expect(screen.getByLabelText("Analyser IA")).toBeDisabled();
    expect(screen.getByLabelText("Télécharger")).toBeDisabled();
    expect(screen.getByLabelText("Copier")).toBeDisabled();
    expect(screen.getByLabelText("Effacer")).toBeDisabled();
  });

  it("calls onAnalyze when the analyze button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Analyser IA"));
    expect(defaultProps.onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("calls onHumanize when the humanize button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Humaniser"));
    expect(defaultProps.onHumanize).toHaveBeenCalledTimes(1);
  });

  it("calls onClean when the clean button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Nettoyer le texte"));
    expect(defaultProps.onClean).toHaveBeenCalledTimes(1);
  });

  it("calls onDownload when the download button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Télécharger"));
    expect(defaultProps.onDownload).toHaveBeenCalledTimes(1);
  });

  it("calls onCopy when the copy button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Copier"));
    expect(defaultProps.onCopy).toHaveBeenCalledTimes(1);
  });

  it("calls onClear when the clear button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Effacer"));
    expect(defaultProps.onClear).toHaveBeenCalledTimes(1);
  });

  it("calls onUndo when the undo button is clicked", async () => {
    const user = userEvent.setup();
    renderActionBar(defaultProps);
    await user.click(screen.getByLabelText("Annuler"));
    expect(defaultProps.onUndo).toHaveBeenCalledTimes(1);
  });

  it("disables undo button when canUndo is false", () => {
    renderActionBar({ ...defaultProps, canUndo: false });
    expect(screen.getByLabelText("Annuler")).toBeDisabled();
  });

  it("disables analyze button while analyzing", () => {
    renderActionBar({ ...defaultProps, isAnalyzing: true });
    expect(screen.getByLabelText("Analyser IA")).toBeDisabled();
  });

  it("disables clean and humanize while processing", () => {
    renderActionBar({ ...defaultProps, isProcessing: true });
    expect(screen.getByLabelText("Nettoyer le texte")).toBeDisabled();
    expect(screen.getByLabelText("Humaniser")).toBeDisabled();
  });

  it("shows copied state text when isCopied is true", () => {
    renderActionBar({ ...defaultProps, isCopied: true });
    expect(screen.getByLabelText("Copié")).toBeInTheDocument();
  });

  it("shows processing text when isProcessing is true", () => {
    renderActionBar({ ...defaultProps, isProcessing: true });
    expect(screen.getByText("Nettoyage...")).toBeInTheDocument();
  });

  it("shows humanizing text when isHumanizing is true", () => {
    renderActionBar({ ...defaultProps, isHumanizing: true });
    expect(screen.getByText("Humanisation...")).toBeInTheDocument();
  });

  it("renders the plagiarism button when onPlagiarism is provided", () => {
    renderActionBar({ ...defaultProps, onPlagiarism: vi.fn() });
    expect(screen.getByLabelText("Vérifier plagiat")).toBeInTheDocument();
  });

  it("does not render the plagiarism button when onPlagiarism is undefined", () => {
    renderActionBar(defaultProps);
    expect(screen.queryByLabelText("Vérifier plagiat")).not.toBeInTheDocument();
  });

  it("calls onPlagiarism when the plagiarism button is clicked", async () => {
    const onPlagiarism = vi.fn();
    const user = userEvent.setup();
    renderActionBar({ ...defaultProps, onPlagiarism });
    await user.click(screen.getByLabelText("Vérifier plagiat"));
    expect(onPlagiarism).toHaveBeenCalledTimes(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  3. TextEditor
// ═══════════════════════════════════════════════════════════════════════

describe("TextEditor", () => {
  it("renders the textarea with the correct placeholder", () => {
    render(<TextEditor value="" onChange={vi.fn()} placeholder="Test placeholder" />);
    expect(screen.getByPlaceholderText("Test placeholder")).toBeInTheDocument();
  });

  it("renders with the default placeholder when none is provided", () => {
    render(<TextEditor value="" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText(/collez ou tapez/i)).toBeInTheDocument();
  });

  it("displays the initial value", () => {
    render(<TextEditor value="Hello world" onChange={vi.fn()} />);
    expect(screen.getByDisplayValue("Hello world")).toBeInTheDocument();
  });

  it("accepts text input and calls onChange", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TextEditor value="" onChange={onChange} />);

    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "a");

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("calls onChange with each keystroke", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TextEditor value="" onChange={onChange} />);

    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "ab");

    // In a controlled component, React resets the value after each keystroke,
    // so each call receives just the single character typed.
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, "a");
    expect(onChange).toHaveBeenNthCalledWith(2, "b");
  });

  it("shows character count when there is text", () => {
    render(<TextEditor value="Hello world" onChange={vi.fn()} />);
    // The component uses value.length.toLocaleString("fr-FR") + " caractères"
    // 11 in French locale is just "11"
    expect(screen.getByText(/11.*caractères/i)).toBeInTheDocument();
  });

  it("does not show character count when text is empty", () => {
    const { container } = render(<TextEditor value="" onChange={vi.fn()} />);
    // No character count element should exist — look for "caractères" text
    expect(container.querySelector("div.absolute")).not.toBeInTheDocument();
  });

  it("formats large character counts with French locale", () => {
    const longText = "a".repeat(1500);
    render(<TextEditor value={longText} onChange={vi.fn()} />);
    // French locale formats 1500 as "1 500" (non-breaking space)
    expect(screen.getByText(/1.*500.*caractères/i)).toBeInTheDocument();
  });

  it("renders as read-only when readOnly is true", () => {
    render(<TextEditor value="Cannot edit" onChange={vi.fn()} readOnly={true} />);
    const textarea = screen.getByRole("textbox");
    expect(textarea.readOnly).toBe(true);
  });

  it("applies custom className to the wrapper", () => {
    const { container } = render(
      <TextEditor value="" onChange={vi.fn()} className="custom-test-class" />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain("custom-test-class");
  });

  it("shows the blinking cursor when empty and not focused", () => {
    render(<TextEditor value="" onChange={vi.fn()} />);
    expect(screen.getByText("|")).toBeInTheDocument();
  });

  it("hides the blinking cursor when text is present", () => {
    render(<TextEditor value="Some text" onChange={vi.fn()} />);
    expect(screen.queryByText("|")).not.toBeInTheDocument();
  });
});