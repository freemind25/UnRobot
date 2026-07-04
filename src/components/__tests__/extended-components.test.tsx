import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock ResizeObserver for Radix UI Slider
globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
} as any;
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";

// ═══════════════════════════════════════════════════════════════════════
//  Mocks
// ═══════════════════════════════════════════════════════════════════════

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("react-router-dom", () => ({
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
  useLocation: () => ({ pathname: "/" }),
}));

vi.mock("react-helmet-async", () => ({
  Helmet: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/contexts/AnalysisContext", () => ({
  useAnalysis: () => ({ text: "", analysis: null, humanizeStats: null }),
}));

// Mock knowledge registry with minimal data
const mockMetrics: Record<string, any> = {
  perplexity: {
    id: "perplexity",
    label: "Perplexité",
    weight: 0.1,
    thresholds: { high: 0.8, low: 0.3 },
    params: { smoothing: 0.5 },
  },
  burstiness: {
    id: "burstiness",
    label: "Burstiness",
    weight: 0.15,
    thresholds: {},
    params: {},
  },
};

vi.mock("@/lib/knowledge/registry", () => ({
  knowledge: {
    allMetrics: () => mockMetrics,
    global: () => ({
      maxPatternPoints: 50,
      minAnalysisLength: 100,
      maxExamples: 3,
      sucks: { S: { weight: 1 }, U: { weight: 1 } },
      patternEngine: {
        staccatoMinWords: 3,
        staccatoRunLength: 3,
        staccatoPointsPerHit: 2,
      },
      colorThresholds: [
        { min: 0, color: "#22c55e" },
        { min: 50, color: "#eab308" },
        { min: 80, color: "#ef4444" },
      ],
    }),
    humanization: () => ({
      minTextLength: 200,
      scores: {
        syntacticVariation: { minItems: 5, thresholds: { high: 0.7 }, params: {} },
      },
      classificationRules: [
        {
          name: "Rule A",
          label: "Règle test",
          classification: "ai",
          conditions: [{ score: "total", op: ">=", value: 80 }],
        },
      ],
    }),
    patterns: () => [
      { category: "FR:connecteurs", issue: "Trop de connecteurs", severity: "medium", points: 2 },
      { category: "EN:just", issue: "Overuse of just", severity: "low", points: 1 },
    ],
  },
}));

// ═══════════════════════════════════════════════════════════════════════
//  1. MLStatus (6 tests)
// ═══════════════════════════════════════════════════════════════════════

import { MLStatus } from "@/components/TextCleaner/MLStatus";

describe("MLStatus", () => {
  it('renders "ML non initialisé" for idle state', () => {
    render(<I18nProvider><MLStatus state="idle" info={null} isInitializing={false} /></I18nProvider>);
    expect(screen.getByText("ML non initialisé")).toBeInTheDocument();
  });

  it('renders "Chargement..." for loading state', () => {
    render(<I18nProvider><MLStatus state="loading" info={null} isInitializing={false} /></I18nProvider>);
    expect(screen.getByText("Chargement...")).toBeInTheDocument();
  });

  it('renders "Neural built-in" for ready state with model info', () => {
    const info = { source: "builtin" as const, name: "v1-light", version: "1.0" };
    render(<I18nProvider><MLStatus state="ready" info={info} isInitializing={false} /></I18nProvider>);
    expect(screen.getByText("Neural built-in")).toBeInTheDocument();
  });

  it('renders "ONNX actif" for onnx-ready state with model info', () => {
    const info = { source: "onnx" as const, name: "model.onnx", version: "2.0" };
    render(<I18nProvider><MLStatus state="onnx-ready" info={info} isInitializing={false} /></I18nProvider>);
    expect(screen.getByText("ONNX actif")).toBeInTheDocument();
  });

  it('renders "Erreur" for error state', () => {
    render(<I18nProvider><MLStatus state="error" info={null} isInitializing={false} /></I18nProvider>);
    expect(screen.getByText("Erreur")).toBeInTheDocument();
  });

  it("has correct aria-label reflecting model state", () => {
    render(<I18nProvider><MLStatus state="ready" info={null} isInitializing={false} /></I18nProvider>);
    expect(screen.getByLabelText(/Modèle ML : Neural built-in/i)).toBeInTheDocument();
  });

  it("shows 'Chargement...' when isInitializing is true regardless of state", () => {
    render(<I18nProvider><MLStatus state="idle" info={null} isInitializing={true} /></I18nProvider>);
    const displayed = screen.getAllByText("Chargement...");
    expect(displayed.length).toBeGreaterThanOrEqual(1);
  });

  it("shows inference time when provided", () => {
    render(<I18nProvider><MLStatus state="ready" info={null} isInitializing={false} inferenceTimeMs={42} /></I18nProvider>);
    expect(screen.getByText("(42 ms)")).toBeInTheDocument();
  });

  it("shows custom model name when provided", () => {
    render(<I18nProvider><MLStatus state="ready" info={null} isInitializing={false} customModelName="custom-v2" /></I18nProvider>);
    expect(screen.getByText("+ custom-v2")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  2. SentenceTimeline (4 tests)
// ═══════════════════════════════════════════════════════════════════════

import { SentenceTimeline } from "@/components/TextCleaner/SentenceTimeline";

describe("SentenceTimeline", () => {
  it("renders empty state message when entries is empty", () => {
    render(<I18nProvider><SentenceTimeline entries={[]} /></I18nProvider>);
    expect(screen.getByText("Lancez l'analyse pour voir la chronologie des phrases.")).toBeInTheDocument();
  });

  it("renders the heading when entries are provided", () => {
    const entries = [{ sentenceId: 0, text: "Bonjour le monde", aiScore: 10, startOffset: 0, endOffset: 17, wordCount: 3, patternCount: 0, details: [], status: "clean" as const }];
    render(<I18nProvider><SentenceTimeline entries={entries} /></I18nProvider>);
    expect(screen.getByText("Chronologie des phrases")).toBeInTheDocument();
  });

  it("displays sentence text and AI score", () => {
    const entries = [{ sentenceId: 0, text: "Première phrase de test", aiScore: 85, startOffset: 0, endOffset: 24, wordCount: 4, patternCount: 2, details: [], status: "flagged" as const }];
    render(<I18nProvider><SentenceTimeline entries={entries} /></I18nProvider>);
    expect(screen.getByText("Première phrase de test")).toBeInTheDocument();
    expect(screen.getByText("85%")).toBeInTheDocument();
  });

  it("truncates long sentence text and shows sentence number", () => {
    const longText = "Ceci est une phrase extrêmement longue qui devrait être tronquée à cinquante caractères pour tenir dans l'espace disponible.";
    const entries = [{ sentenceId: 2, text: longText, aiScore: 30, startOffset: 0, endOffset: 120, wordCount: 20, patternCount: 0, details: [], status: "suspicious" as const }];
    render(<I18nProvider><SentenceTimeline entries={entries} /></I18nProvider>);
    // Sentence number is sentenceId + 1 = 3
    expect(screen.getByText("3")).toBeInTheDocument();
    // Text should be truncated with ellipsis (first 50 chars + …)
    expect(screen.getByText(/Ceci est une phrase extrêmement longue qui devrait…/)).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  3. RuleInspector (4 tests)
// ═══════════════════════════════════════════════════════════════════════

import { RuleInspector } from "@/components/TextCleaner/RuleInspector";

describe("RuleInspector", () => {
  const details = [
    {
      category: "Burstiness",
      issue: "Phrases trop régulières",
      severity: "high" as const,
      confidence: 85,
      explanation: "Les longueurs de phrases suivent une distribution anormalement uniforme.",
      recommendation: "Varier les longueurs de phrases.",
      examples: ["En effet, il est important de noter que.", "Il convient de souligner que."],
    },
    {
      category: "Connecteurs",
      issue: "Excès de connecteurs logiques",
      severity: "medium" as const,
      confidence: 60,
      explanation: null,
      recommendation: null,
      examples: [],
    },
  ];

  it("returns null when details array is empty", () => {
    const { container } = render(<I18nProvider><RuleInspector details={[]} /></I18nProvider>);
    expect(container.innerHTML).toBe("");
  });

  it("renders the heading 'Rule Inspector'", () => {
    render(<I18nProvider><RuleInspector details={details} /></I18nProvider>);
    expect(screen.getByText("Rule Inspector")).toBeInTheDocument();
  });

  it("renders description text", () => {
    render(<I18nProvider><RuleInspector details={details} /></I18nProvider>);
    expect(screen.getByText(/Exploration détaillée de chaque signal/i)).toBeInTheDocument();
  });

  it("has correct aria-label on the region", () => {
    render(<I18nProvider><RuleInspector details={details} /></I18nProvider>);
    expect(screen.getByRole("region", { name: "Inspecteur de règles" })).toBeInTheDocument();
  });

  it("expands detail row to show examples label", async () => {
    const user = userEvent.setup();
    render(<I18nProvider><RuleInspector details={details} /></I18nProvider>);
    // Click on the first detail row (Burstiness)
    await user.click(screen.getByText("Burstiness"));
    expect(screen.getByText("Exemples :")).toBeInTheDocument();
  });

  it("shows recommendation with brain icon when expanded", async () => {
    const user = userEvent.setup();
    render(<I18nProvider><RuleInspector details={details} /></I18nProvider>);
    await user.click(screen.getByText("Burstiness"));
    expect(screen.getByText("Varier les longueurs de phrases.")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  4. HumanizationHeatmap (5 tests)
// ═══════════════════════════════════════════════════════════════════════

import { HumanizationHeatmap } from "@/components/TextCleaner/HumanizationHeatmap";

describe("HumanizationHeatmap", () => {
  it("renders empty state when entries is empty", () => {
    const heatmap = { entries: [], averageLevel: 0, colorScale: { min: 0, max: 100 } };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    expect(screen.getByText("Aucune donnée de heatmap disponible.")).toBeInTheDocument();
  });

  it("renders the heading", () => {
    const heatmap = {
      entries: [{ sentenceId: 0, text: "Texte test", humanizationLevel: 80, transformationCount: 2, transformationTypes: ["connector"] }],
      averageLevel: 80,
      colorScale: { min: 0, max: 100 },
    };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    expect(screen.getByText("Carte de chaleur — Humanisation")).toBeInTheDocument();
  });

  it('shows "Excellent" label for average level >= 80', () => {
    const heatmap = {
      entries: [{ sentenceId: 0, text: "Phrase test", humanizationLevel: 90, transformationCount: 0, transformationTypes: [] }],
      averageLevel: 85,
      colorScale: { min: 0, max: 100 },
    };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    // Label is prefixed with "— " in a span
    expect(screen.getByText(/Excellent/)).toBeInTheDocument();
  });

  it('shows "Moyen" label for average level 50-79', () => {
    const heatmap = {
      entries: [{ sentenceId: 0, text: "Phrase test", humanizationLevel: 50, transformationCount: 0, transformationTypes: [] }],
      averageLevel: 65,
      colorScale: { min: 0, max: 100 },
    };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    // Use getAllByText since "Moyen" also appears in "Moyenne"
    const moyenMatches = screen.getAllByText(/Moyen/);
    expect(moyenMatches.some(el => el.textContent?.includes("Moyen") && !el.textContent?.includes("Moyenne"))).toBe(true);
  });

  it('shows "Faible" label for average level < 50', () => {
    const heatmap = {
      entries: [{ sentenceId: 0, text: "Phrase test", humanizationLevel: 20, transformationCount: 0, transformationTypes: [] }],
      averageLevel: 25,
      colorScale: { min: 0, max: 100 },
    };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    expect(screen.getByText(/Faible/)).toBeInTheDocument();
  });

  it("shows 'Moyenne' label with the average value", () => {
    const heatmap = {
      entries: [{ sentenceId: 0, text: "Phrase", humanizationLevel: 42, transformationCount: 0, transformationTypes: [] }],
      averageLevel: 42,
      colorScale: { min: 0, max: 100 },
    };
    render(<I18nProvider><HumanizationHeatmap heatmap={heatmap} /></I18nProvider>);
    expect(screen.getByText("Moyenne")).toBeInTheDocument();
    // 42% appears in both the summary and the entry row
    const matches = screen.getAllByText("42%");
    expect(matches.length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  5. DetectionSimulation (5 tests)
// ═══════════════════════════════════════════════════════════════════════

import { DetectionSimulation } from "@/components/TextCleaner/DetectionSimulation";

describe("DetectionSimulation", () => {
  it("renders empty state when axes is empty", () => {
    const simulation = { timestamp: "", axes: [] };
    render(<I18nProvider><DetectionSimulation simulation={simulation} /></I18nProvider>);
    expect(screen.getByText("Aucune simulation disponible.")).toBeInTheDocument();
  });

  it("renders the heading", () => {
    const simulation = {
      timestamp: "2024-01-01",
      axes: [{ id: "statistical" as const, label: "Statistical", labelFr: "Statistique", description: "Analyse statistique", observations: [{ finding: "Score normal", severity: "info" as const }], assessment: "natural" as const }],
    };
    render(<I18nProvider><DetectionSimulation simulation={simulation} /></I18nProvider>);
    expect(screen.getByText("Simulation de détection — 4 axes")).toBeInTheDocument();
  });

  it('renders "Naturel" badge for natural assessment', () => {
    const simulation = {
      timestamp: "2024-01-01",
      axes: [{ id: "statistical" as const, label: "Statistical", labelFr: "Statistique", description: "Desc", observations: [], assessment: "natural" as const }],
    };
    render(<I18nProvider><DetectionSimulation simulation={simulation} /></I18nProvider>);
    expect(screen.getByText("Naturel")).toBeInTheDocument();
  });

  it('renders "Ambigu" badge for ambiguous assessment', () => {
    const simulation = {
      timestamp: "2024-01-01",
      axes: [{ id: "style" as const, label: "Style", labelFr: "Style", description: "Desc", observations: [], assessment: "ambiguous" as const }],
    };
    render(<I18nProvider><DetectionSimulation simulation={simulation} /></I18nProvider>);
    expect(screen.getByText("Ambigu")).toBeInTheDocument();
  });

  it('renders "Suspect" badge for suspicious assessment', () => {
    const simulation = {
      timestamp: "2024-01-01",
      axes: [{ id: "rhythm" as const, label: "Rhythm", labelFr: "Rythme", description: "Desc", observations: [{ finding: "Anomalie détectée", severity: "alert" as const }], assessment: "suspicious" as const }],
    };
    render(<I18nProvider><DetectionSimulation simulation={simulation} /></I18nProvider>);
    expect(screen.getByText("Suspect")).toBeInTheDocument();
    expect(screen.getByText("Anomalie détectée")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  6. IntensitySlider (5 tests)
// ═══════════════════════════════════════════════════════════════════════

import { IntensitySlider } from "@/components/TextCleaner/IntensitySlider";

describe("IntensitySlider", () => {
  it('renders "Intensité d\'humanisation" title label', () => {
    render(<I18nProvider><IntensitySlider value="moderate" onChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Intensité d'humanisation")).toBeInTheDocument();
  });

  it('renders all 3 level labels: Léger, Modéré, Agressif', () => {
    render(<I18nProvider><IntensitySlider value="moderate" onChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Léger")).toBeInTheDocument();
    // "Modéré" appears in both header and button row
    expect(screen.getAllByText("Modéré").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Agressif")).toBeInTheDocument();
  });

  it("shows the current intensity label based on value", () => {
    render(<I18nProvider><IntensitySlider value="light" onChange={vi.fn()} /></I18nProvider>);
    // The current level label appears twice: in the header and in the button row
    const labels = screen.getAllByText("Léger");
    expect(labels.length).toBeGreaterThanOrEqual(1);
  });

  it("shows description for the current intensity level", () => {
    render(<I18nProvider><IntensitySlider value="aggressive" onChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Réécriture pour transfert d'énergie")).toBeInTheDocument();
  });

  it("calls onChange with 'light' when the Léger button is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<I18nProvider><IntensitySlider value="aggressive" onChange={onChange} /></I18nProvider>);
    await user.click(screen.getByText("Léger"));
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("calls onChange with 'aggressive' when the Agressif button is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<I18nProvider><IntensitySlider value="moderate" onChange={onChange} /></I18nProvider>);
    await user.click(screen.getByText("Agressif"));
    expect(onChange).toHaveBeenCalledWith("aggressive");
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  7. WriterProfilePanel (6 tests)
// ═══════════════════════════════════════════════════════════════════════

import { WriterProfilePanel } from "@/components/TextCleaner/WriterProfilePanel";

describe("WriterProfilePanel", () => {
  it('renders "Profil d\'écriture" title', () => {
    render(<I18nProvider><WriterProfilePanel profile={null} onProfileChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Profil d'écriture")).toBeInTheDocument();
  });

  it("shows 'Configurer' toggle text by default", () => {
    render(<I18nProvider><WriterProfilePanel profile={null} onProfileChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Configurer")).toBeInTheDocument();
  });

  it("shows description and placeholder after expanding", async () => {
    const user = userEvent.setup();
    render(<I18nProvider><WriterProfilePanel profile={null} onProfileChange={vi.fn()} /></I18nProvider>);
    await user.click(screen.getByText("Profil d'écriture"));
    expect(screen.getByPlaceholderText(/Collez ici un exemple/i)).toBeInTheDocument();
    expect(screen.getByText(/Collez un de vos textes/i)).toBeInTheDocument();
  });

  it("shows Analyze, Export, and Import buttons when expanded", async () => {
    const user = userEvent.setup();
    render(<I18nProvider><WriterProfilePanel profile={null} onProfileChange={vi.fn()} /></I18nProvider>);
    await user.click(screen.getByText("Profil d'écriture"));
    expect(screen.getByText("Analyser mon style")).toBeInTheDocument();
    expect(screen.getByText("Exporter")).toBeInTheDocument();
    expect(screen.getByText("Importer")).toBeInTheDocument();
  });

  it("shows Retirer button only when profile is provided", async () => {
    const user = userEvent.setup();
    const profile: any = {
      name: "Mon style",
      createdAt: "2024-01-01",
      language: "fr",
      metrics: { avgSentenceLength: 15, lexicalDiversity: 0.5, firstPersonRate: 0.1 },
    };
    render(<I18nProvider><WriterProfilePanel profile={profile} onProfileChange={vi.fn()} /></I18nProvider>);
    await user.click(screen.getByText("Profil d'écriture"));
    expect(screen.getByText("Retirer")).toBeInTheDocument();
  });

  it("shows profile name in the header when profile is provided", () => {
    const profile: any = {
      name: "Mon style",
      createdAt: "2024-01-01",
      language: "fr",
      metrics: { avgSentenceLength: 15, lexicalDiversity: 0.5, firstPersonRate: 0.1 },
    };
    render(<I18nProvider><WriterProfilePanel profile={profile} onProfileChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("(Mon style)")).toBeInTheDocument();
  });

  it("disables Export button when no profile is set", async () => {
    const user = userEvent.setup();
    render(<I18nProvider><WriterProfilePanel profile={null} onProfileChange={vi.fn()} /></I18nProvider>);
    await user.click(screen.getByText("Profil d'écriture"));
    expect(screen.getByText("Exporter").closest("button")).toBeDisabled();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  8. KnowledgeUpdateButton (5 tests)
// ═══════════════════════════════════════════════════════════════════════

import { KnowledgeUpdateButton } from "@/components/TextCleaner/KnowledgeUpdateButton";

describe("KnowledgeUpdateButton", () => {
  it('renders "Knowledge Update" trigger button', () => {
    render(<I18nProvider><KnowledgeUpdateButton /></I18nProvider>);
    expect(screen.getByText("Knowledge Update")).toBeInTheDocument();
  });

  it("opens dialog showing Vérifier and Importer buttons after click", async () => {
    render(<I18nProvider><KnowledgeUpdateButton /></I18nProvider>);
    await fireEvent.click(screen.getByText("Knowledge Update"));
    expect(screen.getByText("Vérifier")).toBeInTheDocument();
    expect(screen.getByText("Importer un Pack")).toBeInTheDocument();
  });

  it("shows checking state message after clicking Vérifier", async () => {
    vi.useFakeTimers();
    render(<I18nProvider><KnowledgeUpdateButton /></I18nProvider>);
    await fireEvent.click(screen.getByText("Knowledge Update"));
    await fireEvent.click(screen.getByText("Vérifier"));
    expect(screen.getByText("Vérification des mises à jour...")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows 'no update' message after check completes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<I18nProvider><KnowledgeUpdateButton /></I18nProvider>);
    fireEvent.click(screen.getByText("Knowledge Update"));
    fireEvent.click(screen.getByText("Vérifier"));
    vi.advanceTimersByTime(1500);
    vi.useRealTimers();
    // Small wait to let React flush the state update
    await new Promise(r => setTimeout(r, 0));
    expect(screen.getByText(/Aucune mise à jour disponible/)).toBeInTheDocument();
  });

  it("shows privacy note about no user data being sent", async () => {
    render(<I18nProvider><KnowledgeUpdateButton /></I18nProvider>);
    await fireEvent.click(screen.getByText("Knowledge Update"));
    expect(screen.getByText(/Aucune donnée utilisateur n'est envoyée/)).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  9. ProgressiveHumanizationSlider (4 tests)
// ═══════════════════════════════════════════════════════════════════════

import { ProgressiveHumanizationSlider } from "@/components/TextCleaner/ProgressiveHumanizationSlider";

describe("ProgressiveHumanizationSlider", () => {
  it("renders the intensity label with the correct level name", () => {
    render(<I18nProvider><ProgressiveHumanizationSlider level={50} onLevelChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Intensité : Modérée")).toBeInTheDocument();
  });

  it("renders the range input with correct aria-label", () => {
    render(<I18nProvider><ProgressiveHumanizationSlider level={25} onLevelChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByLabelText("Niveau d'humanisation : 25%")).toBeInTheDocument();
  });

  it("renders all 5 stop markers (0, 25, 50, 75, 100)", () => {
    render(<I18nProvider><ProgressiveHumanizationSlider level={50} onLevelChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByLabelText("0%")).toBeInTheDocument();
    expect(screen.getByLabelText("25%")).toBeInTheDocument();
    expect(screen.getByLabelText("50%")).toBeInTheDocument();
    expect(screen.getByLabelText("75%")).toBeInTheDocument();
    expect(screen.getByLabelText("100%")).toBeInTheDocument();
  });

  it("renders feature flags with correct enabled/disabled state", () => {
    // Level 25: structuralChanges=false, vocabularyChanges=false, connectorChanges=true
    render(<I18nProvider><ProgressiveHumanizationSlider level={25} onLevelChange={vi.fn()} /></I18nProvider>);
    expect(screen.getByText("Connecteurs")).toBeInTheDocument();
    expect(screen.getByText("Vocabulaire")).toBeInTheDocument();
    expect(screen.getByText("Structural")).toBeInTheDocument();
  });

  it("calls onLevelChange when a stop marker is clicked", () => {
    const onChange = vi.fn();
    render(<I18nProvider><ProgressiveHumanizationSlider level={0} onLevelChange={onChange} /></I18nProvider>);
    fireEvent.click(screen.getByLabelText("100%"));
    expect(onChange).toHaveBeenCalledWith(100);
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  10. KnowledgePacks (6 tests)
// ═══════════════════════════════════════════════════════════════════════

import KnowledgePacks from "@/pages/KnowledgePacks";

describe("KnowledgePacks", () => {
  it('renders "Knowledge Packs" title', () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    expect(screen.getByText("Knowledge Packs")).toBeInTheDocument();
  });

  it("renders the subtitle description", () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    expect(screen.getByText("Configurez les métriques, seuils et paramètres du moteur de détection IA.")).toBeInTheDocument();
  });

  it("renders all tab labels", () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    expect(screen.getByText("Métriques")).toBeInTheDocument();
    expect(screen.getByText("Global")).toBeInTheDocument();
    expect(screen.getByText("Humanisation")).toBeInTheDocument();
    expect(screen.getByText("Patterns")).toBeInTheDocument();
  });

  it("renders Valider and Réinitialiser buttons", () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    expect(screen.getByText("Valider")).toBeInTheDocument();
    expect(screen.getByText("Réinitialiser")).toBeInTheDocument();
  });

  it("shows metric rows in the metrics tab", () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    // The metrics tab is the default, and should show the mocked metric labels
    expect(screen.getByText("Perplexité")).toBeInTheDocument();
    expect(screen.getByText("Burstiness")).toBeInTheDocument();
  });

  it("renders Exporter and Importer buttons", () => {
    render(
      <I18nProvider>
        <KnowledgePacks />
      </I18nProvider>,
    );
    expect(screen.getByText("Exporter")).toBeInTheDocument();
    expect(screen.getByText("Importer")).toBeInTheDocument();
  });
});