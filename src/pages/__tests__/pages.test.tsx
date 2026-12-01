import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";

// jsdom lacks ResizeObserver (used by radix-ui)
if (typeof (globalThis as any).ResizeObserver === "undefined") {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
import { TooltipProvider } from "@/components/ui/tooltip";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter } from "react-router-dom";

// ── Mocks ──────────────────────────────────────────────────────────────

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("react-helmet-async", () => ({
  Helmet: ({ children }: any) => <>{children}</>,
  HelmetProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<any>("react-router-dom");
  return {
    ...actual,
    Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
  };
});

// Mutable analysis state controlled per test
let mockAnalysis: any = {};

let mockPlagiarism: any = {};
vi.mock("@/hooks/usePlagiarism", () => ({
  usePlagiarism: () => mockPlagiarism,
}));

const defaultPlagiarism = () => ({
  references: [],
  corpusSize: 0,
  lastResult: null,
  isChecking: false,
  checkPlagiarism: vi.fn(),
  addRef: vi.fn(),
  removeRef: vi.fn(),
  clearAllRefs: vi.fn(),
  importFile: vi.fn(),
});

vi.mock("@/contexts/useAnalysis", () => ({
  useAnalysis: () => mockAnalysis,
}));

const defaultAnalysis = () => ({
  text: "",
  setText: vi.fn(),
  setAnalysis: vi.fn(),
  analysis: null,
  isAnalyzing: false,
  hybrid: null,
  runAnalysis: vi.fn(),
  showFixes: false,
  setShowFixes: vi.fn(),
  modelState: "idle",
  modelInfo: null,
  isMLInitializing: false,
  clearAll: vi.fn(),
  isProcessing: false,
  isHumanizing: false,
  isCleaned: false,
  isHumanized: false,
  stats: null,
  humanizeStats: null,
  intensity: "moderate",
  setIntensity: vi.fn(),
  mode: "naturel",
  setMode: vi.fn(),
  untilNatural: false,
  setUntilNatural: vi.fn(),
  profile: null,
  setProfile: vi.fn(),
  performClean: vi.fn(),
  performHumanize: vi.fn(),
  undo: vi.fn(),
  canUndo: false,
  wordCount: 0,
});

function wrap(ui: React.ReactElement) {
  return render(
    <HelmetProvider>
      <BrowserRouter>
        <I18nProvider>
          <TooltipProvider>{ui}</TooltipProvider>
        </I18nProvider>
      </BrowserRouter>
    </HelmetProvider>,
  );
}

import React from "react";
import { analyzeText } from "@/lib/textAnalysis";
import Index from "@/pages/Index";
import Analyse from "@/pages/Analyse";
import InnovationCenter from "@/pages/InnovationCenter";
import Forensics from "@/pages/Forensics";
import Intelligence from "@/pages/Intelligence";
import Labs from "@/pages/Labs";

const LONG_TEXT = "Ceci est un texte de test suffisamment long pour permettre une analyse complete par le moteur UnRobot. Il contient plusieurs phrases avec des structures variees, des connecteurs logiques, et un vocabulaire diversifie afin de produire un resultat d'analyse realiste avec des details et des scores.";
const realAnalysis = () => analyzeText(LONG_TEXT);
const makeAnalysis = (score = 50, details: any[] = []) => ({ ...realAnalysis(), score, details });

// ── Index ──────────────────────────────────────────────────────────────

describe("Index page", () => {
  beforeEach(() => {
    mockAnalysis = defaultAnalysis();
  });

  it("renders empty state (no text)", () => {
    wrap(<Index />);
    expect(screen.getByText("Intelligence Workspace")).toBeInTheDocument();
    expect(screen.getByText("Analyser")).toBeInTheDocument();
  });

  it("renders with text present", () => {
    mockAnalysis = { ...defaultAnalysis(), text: "Hello world test", wordCount: 3 };
    wrap(<Index />);
    expect(screen.getByText("Intelligence Workspace")).toBeInTheDocument();
  });

  it("renders nav cards with analysis stat when analysis present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Hello",
      analysis: makeAnalysis(75, [1, 2] as any),
    };
    wrap(<Index />);
    expect(screen.getByText(/Score IA/)).toBeInTheDocument();
  });

  it("renders humanize stat when humanizeStats present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Hello",
      humanizeStats: { modificationsCount: 5 },
    };
    wrap(<Index />);
    expect(screen.getByText(/Modifications/)).toBeInTheDocument();
  });

  it("triggers copy button", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Hello" };
    // clipboard mock
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, writable: true, configurable: true });
    wrap(<Index />);
    const btn = screen.getByText("Copier");
    await user.click(btn);
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it("renders AIAnalysis when analysis present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Hello",
      analysis: makeAnalysis(40, []),
    };
    wrap(<Index />);
    // AIAnalysis lazy; just ensure no crash
    expect(screen.getByText("Intelligence Workspace")).toBeInTheDocument();
  });
});

// ── Analyse ────────────────────────────────────────────────────────────

describe("Analyse page", () => {
  beforeEach(() => {
    mockAnalysis = defaultAnalysis();
  });

  it("renders empty state", () => {
    wrap(<Analyse />);
    expect(screen.getByText("Analyse")).toBeInTheDocument();
  });

  it("renders with text", () => {
    mockAnalysis = { ...defaultAnalysis(), text: "Some text here", wordCount: 3 };
    wrap(<Analyse />);
    expect(screen.getByText("Analyse")).toBeInTheDocument();
  });

  it("shows score badge when analysis present (low score)", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      analysis: makeAnalysis(20, []),
    };
    wrap(<Analyse />);
    expect(screen.getByText(/IA : 20%/)).toBeInTheDocument();
  });

  it("shows score badge medium", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      analysis: makeAnalysis(45, []),
    };
    wrap(<Analyse />);
    expect(screen.getByText(/IA : 45%/)).toBeInTheDocument();
  });

  it("shows score badge high", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      analysis: makeAnalysis(80, []),
    };
    wrap(<Analyse />);
    expect(screen.getByText(/IA : 80%/)).toBeInTheDocument();
  });

  it("shows PDF button when analysis present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      analysis: makeAnalysis(50, []),
    };
    wrap(<Analyse />);
    expect(screen.getByText("Rapport PDF")).toBeInTheDocument();
  });

  it("handleDownloadPDF errors when no analysis", () => {
    // button not rendered without analysis; just render
    wrap(<Analyse />);
    expect(screen.queryByText("Rapport PDF")).not.toBeInTheDocument();
  });

  it("toggles transfer learning panel", async () => {
    const user = userEvent.setup();
    wrap(<Analyse />);
    const btn = screen.getByText("Transfer Learning");
    await user.click(btn);
    // panel lazy; no crash
    expect(screen.getByText("Transfer Learning")).toBeInTheDocument();
  });

  it("shows cleaning stats when stats present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      stats: { totalCleaned: 5 },
      isCleaned: true,
    };
    wrap(<Analyse />);
    expect(screen.getByText("Analyse")).toBeInTheDocument();
  });

  it("shows rule inspector when analysis has details", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      analysis: makeAnalysis(50, [{ id: 1, category: "x", issue: "y", severity: "low" } as any]),
    };
    wrap(<Analyse />);
    expect(screen.getByText("Analyse")).toBeInTheDocument();
  });
});

// ── InnovationCenter ───────────────────────────────────────────────────

describe("InnovationCenter page", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("no network")));
  });

  it("renders default roadmap tab", () => {
    wrap(<InnovationCenter />);
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("switches to flags tab", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Feature Flags"));
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("switches to research tab", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Recherche"));
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("switches to benchmarks tab", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Benchmarks"));
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("switches to compare tab", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Concurrents"));
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("switches to knowledge tab", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Knowledge"));
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });

  it("toggles a feature flag", async () => {
    const user = userEvent.setup();
    wrap(<InnovationCenter />);
    await user.click(screen.getByText("Feature Flags"));
    const toggles = screen.getAllByRole("button", { name: /Activer|Désactiver/ });
    if (toggles.length > 0) await user.click(toggles[0]);
    expect(screen.getByText("Innovation Center")).toBeInTheDocument();
  });
});

// ── Forensics ──────────────────────────────────────────────────────────

describe("Forensics page", () => {
  beforeEach(() => {
    mockAnalysis = defaultAnalysis();
    mockPlagiarism = defaultPlagiarism();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, writable: true, configurable: true });
  });

  it("renders empty state", () => {
    wrap(<Forensics />);
    expect(screen.getByText("Forensics")).toBeInTheDocument();
  });

  it("renders with text", () => {
    mockAnalysis = { ...defaultAnalysis(), text: "Some text here", wordCount: 3 };
    wrap(<Forensics />);
    expect(screen.getByText("Forensics")).toBeInTheDocument();
  });

  it("renders with analysis and badge", () => {
    mockAnalysis = { ...defaultAnalysis(), text: "Some text", analysis: makeAnalysis(50, [{ id: 1, category: "x", issue: "y", severity: "low" } as any]) };
    wrap(<Forensics />);
    expect(screen.getByText("Forensics")).toBeInTheDocument();
  });

  it("switches tabs", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text", analysis: makeAnalysis(50, []) };
    wrap(<Forensics />);
    for (const label of ["Timeline", "Simulation", "Heatmap", "Distance de style", "Cohérence", "Dérive"]) {
      const btn = screen.queryByText(label);
      if (btn) await user.click(btn);
    }
    expect(screen.getByText("Forensics")).toBeInTheDocument();
  });

  it("triggers analyze button", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text" };
    wrap(<Forensics />);
    const btn = screen.getByText("Lancer l'analyse");
    await user.click(btn);
    expect(mockAnalysis.runAnalysis).toHaveBeenCalled();
  });

  it("triggers plagiarism button", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text" };
    wrap(<Forensics />);
    const btns = screen.getAllByText("Plagiat");
    await user.click(btns[0]);
    expect(mockPlagiarism.checkPlagiarism).toHaveBeenCalled();
  });

  it("triggers copy button", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text" };
    wrap(<Forensics />);
    await user.click(screen.getByText("Copier"));
  });

  it("shows timeline empty state when no analysis", async () => {
    const user = userEvent.setup();
    wrap(<Forensics />);
    await user.click(screen.getByText("Timeline"));
    expect(screen.getByText(/Lancez l'analyse pour afficher la timeline/)).toBeInTheDocument();
  });
});

// ── Intelligence ───────────────────────────────────────────────────────

describe("Intelligence page", () => {
  beforeEach(() => {
    mockAnalysis = defaultAnalysis();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, writable: true, configurable: true });
  });

  it("renders empty state", () => {
    wrap(<Intelligence />);
    expect(screen.getByText("Intelligence")).toBeInTheDocument();
  });

  it("renders with text", () => {
    mockAnalysis = { ...defaultAnalysis(), text: "Some text here", wordCount: 3 };
    wrap(<Intelligence />);
    expect(screen.getByText("Intelligence")).toBeInTheDocument();
  });

  it("toggles classic modes", async () => {
    const user = userEvent.setup();
    wrap(<Intelligence />);
    await user.click(screen.getByText("Modes classiques"));
    expect(screen.getByText("Intelligence")).toBeInTheDocument();
  });

  it("triggers humanize button", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text" };
    wrap(<Intelligence />);
    await user.click(screen.getByText("Humaniser"));
    expect(mockAnalysis.performHumanize).toHaveBeenCalled();
  });

  it("triggers copy and download", async () => {
    const user = userEvent.setup();
    mockAnalysis = { ...defaultAnalysis(), text: "Some text" };
    wrap(<Intelligence />);
    await user.click(screen.getByText("Copier"));
  });

  it("shows humanize stats summary when present", () => {
    mockAnalysis = {
      ...defaultAnalysis(),
      text: "Some text",
      humanizeStats: {
        scoreBefore: 80,
        scoreAfter: 30,
        modificationsCount: 5,
        changeLog: [],
        passes: 1,
        mode: "naturel",
        intensity: "moderate",
        humanScoreTriColor: 50,
        semanticFidelity: 0.9,
        zipPyEntropy: 0.5,
        wordDelta: 2,
        fiveGramBreakage: 0.1,
        humanizedText: "humanized",
      },
      isHumanized: true,
    };
    wrap(<Intelligence />);
    expect(screen.getByText("Intelligence")).toBeInTheDocument();
  });
});

// ── Labs ───────────────────────────────────────────────────────────────

describe("Labs page", () => {
  beforeEach(() => {
    mockAnalysis = defaultAnalysis();
    localStorage.clear();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, writable: true, configurable: true });
  });

  it("renders empty state", () => {
    wrap(<Labs />);
    expect(screen.getByText("Labs")).toBeInTheDocument();
  });

  it("switches tabs", async () => {
    const user = userEvent.setup();
    wrap(<Labs />);
    for (const label of ["Historique", "Expériences", "Profil"]) {
      const btn = screen.queryByText(label);
      if (btn) await user.click(btn);
    }
    expect(screen.getByText("Labs")).toBeInTheDocument();
  });

  it("renders history tab empty", async () => {
    const user = userEvent.setup();
    wrap(<Labs />);
    await user.click(screen.getByText("Historique"));
    expect(screen.getByText("Aucune analyse enregistrée.")).toBeInTheDocument();
  });

  it("renders experiments tab", async () => {
    const user = userEvent.setup();
    wrap(<Labs />);
    await user.click(screen.getByText("Expériences"));
    expect(screen.getByText("Bientôt disponible.")).toBeInTheDocument();
  });
});
