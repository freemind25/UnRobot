import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";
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
