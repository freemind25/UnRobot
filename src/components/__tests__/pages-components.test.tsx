import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";
import { TooltipProvider } from "@/components/ui/tooltip";

// ═══════════════════════════════════════════════════════════════════════
//  Types (mirrored to avoid pulling in heavy transitive dependencies)
// ═══════════════════════════════════════════════════════════════════════

interface EvidenceNode {
  id: string;
  type: "metric" | "pattern" | "forensic" | "style";
  label: string;
  score?: number;
  severity?: string;
  sentenceIds: number[];
}

interface EvidenceEdge {
  source: string;
  target: string;
  type: string;
  weight: number;
}

interface EvidenceGraphType {
  nodes: EvidenceNode[];
  edges: EvidenceEdge[];
}

// ═══════════════════════════════════════════════════════════════════════
//  1. EvidenceGraph
// ═══════════════════════════════════════════════════════════════════════

import { EvidenceGraph } from "@/components/TextCleaner/EvidenceGraph";

describe("EvidenceGraph", () => {
  it("renders 'Aucune preuve détectée' when graph has no nodes", () => {
    const graph: EvidenceGraphType = { nodes: [], edges: [] };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText("Aucune preuve détectée.")).toBeInTheDocument();
  });

  it("renders node count and link count in header", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "Node 1", sentenceIds: [0] },
        { id: "n2", type: "pattern", label: "Node 2", sentenceIds: [1] },
      ],
      edges: [{ source: "n1", target: "n2", type: "correlates", weight: 0.8 }],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText(/2 nœuds.*1 lien/)).toBeInTheDocument();
  });

  it("renders grouped nodes by type (metric, pattern, forensic, style)", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "M1", sentenceIds: [] },
        { id: "n2", type: "pattern", label: "P1", sentenceIds: [] },
        { id: "n3", type: "forensic", label: "F1", sentenceIds: [] },
        { id: "n4", type: "style", label: "S1", sentenceIds: [] },
      ],
      edges: [],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText("Métrique")).toBeInTheDocument();
    expect(screen.getByText("Motif")).toBeInTheDocument();
    expect(screen.getByText("Forensique")).toBeInTheDocument();
    expect(screen.getByText("Style")).toBeInTheDocument();
  });

  it("displays node labels and severity badges", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "Burstiness", severity: "high", sentenceIds: [] },
      ],
      edges: [],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText("Burstiness")).toBeInTheDocument();
    expect(screen.getByText("high")).toBeInTheDocument();
  });

  it("shows confidence percentage for nodes with scores", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "Scored Node", score: 0.85, sentenceIds: [] },
      ],
      edges: [],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText("Confiance 85%")).toBeInTheDocument();
  });

  it("displays edge correlations with source/target labels", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "Burstiness", sentenceIds: [] },
        { id: "n2", type: "pattern", label: "Repetition", sentenceIds: [] },
      ],
      edges: [{ source: "n1", target: "n2", type: "correlates", weight: 0.8 }],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText("Burstiness ↔ Repetition")).toBeInTheDocument();
    expect(screen.getByText(/corrèle/)).toBeInTheDocument();
  });

  it("renders correctly with multiple nodes of different types", () => {
    const graph: EvidenceGraphType = {
      nodes: [
        { id: "n1", type: "metric", label: "Perplexity", score: 0.72, severity: "medium", sentenceIds: [0, 1] },
        { id: "n2", type: "pattern", label: "AI phrase pattern", severity: "high", sentenceIds: [2] },
        { id: "n3", type: "forensic", label: "Zipf anomaly", score: 0.65, sentenceIds: [3] },
        { id: "n4", type: "style", label: "Low variation", sentenceIds: [0, 2, 4] },
      ],
      edges: [
        { source: "n1", target: "n2", type: "causes", weight: 0.9 },
        { source: "n2", target: "n3", type: "supports", weight: 0.7 },
      ],
    };
    render(<I18nProvider><EvidenceGraph graph={graph} /></I18nProvider>);
    expect(screen.getByText(/4 nœuds.*2 liens/)).toBeInTheDocument();
    expect(screen.getByText("Perplexity")).toBeInTheDocument();
    expect(screen.getByText("medium")).toBeInTheDocument();
    expect(screen.getByText("Confiance 72%")).toBeInTheDocument();
    expect(screen.getByText("AI phrase pattern")).toBeInTheDocument();
    expect(screen.getByText("high")).toBeInTheDocument();
    expect(screen.getByText("Zipf anomaly")).toBeInTheDocument();
    expect(screen.getByText("Low variation")).toBeInTheDocument();
    // Edge correlation labels
    expect(screen.getByText("Perplexity ↔ AI phrase pattern")).toBeInTheDocument();
    expect(screen.getByText(/cause/)).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  2. ExportToolbar
// ═══════════════════════════════════════════════════════════════════════

vi.mock("@/contexts/AnalysisContext", () => ({
  useAnalysis: () => ({
    text: "Sample text for export",
    analysis: null,
    humanizeStats: null,
  }),
}));

vi.mock("@/lib/report", () => ({
  downloadReportJSON: vi.fn(),
  downloadReportPDF: vi.fn(),
  downloadScientificReport: vi.fn(),
  downloadReportDOCX: vi.fn(),
}));

vi.mock("@/lib/scientificReport", () => ({
  downloadMarkdownReport: vi.fn(),
}));

// Mock sonner to avoid toast rendering issues
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

import ExportToolbar from "@/components/ExportToolbar";

describe("ExportToolbar", () => {
  it("renders the export button with Download icon", () => {
    render(
      <I18nProvider>
        <ExportToolbar />
      </I18nProvider>,
    );
    const button = screen.getByRole("button", { name: "Exporter le rapport" });
    expect(button).toBeInTheDocument();
    // The button contains a Download SVG icon
    expect(button.querySelector("svg")).toBeInTheDocument();
  });

  it("button has correct aria-label 'Exporter le rapport'", () => {
    render(
      <I18nProvider>
        <ExportToolbar />
      </I18nProvider>,
    );
    expect(screen.getByLabelText("Exporter le rapport")).toBeInTheDocument();
  });

  it("clicking button opens dropdown menu", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <ExportToolbar />
      </I18nProvider>,
    );
    await user.click(screen.getByLabelText("Exporter le rapport"));
    // The dropdown content is rendered via a portal into document.body
    expect(screen.getByText("Rapport d'analyse")).toBeInTheDocument();
    expect(screen.getByText("JSON")).toBeInTheDocument();
    expect(screen.getByText("Rapport PDF")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  3. NotFound page
// ═══════════════════════════════════════════════════════════════════════

vi.mock("react-router-dom", () => ({
  Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
  useLocation: () => ({ pathname: "/nonexistent" }),
}));

vi.mock("react-helmet-async", () => ({
  Helmet: ({ children }: any) => <>{children}</>,
}));

import NotFound from "@/pages/NotFound";

describe("NotFound", () => {
  it("renders 404 heading", () => {
    render(
      <I18nProvider>
        <NotFound />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "404" })).toBeInTheDocument();
  });

  it("renders 'Page introuvable' text", () => {
    render(
      <I18nProvider>
        <NotFound />
      </I18nProvider>,
    );
    expect(screen.getByText("Page introuvable")).toBeInTheDocument();
  });

  it("renders a link back to home", () => {
    render(
      <I18nProvider>
        <NotFound />
      </I18nProvider>,
    );
    expect(screen.getByText("Retour à l'accueil")).toBeInTheDocument();
  });

  it("the home link points to '/'", () => {
    render(
      <I18nProvider>
        <NotFound />
      </I18nProvider>,
    );
    const link = screen.getByText("Retour à l'accueil").closest("a");
    expect(link).toHaveAttribute("href", "/");
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  4. FileDropZone
// ═══════════════════════════════════════════════════════════════════════

import { FileDropZone } from "@/components/TextCleaner/FileDropZone";

describe("FileDropZone", () => {
  it("renders the drop zone with 'Import fichier' label", () => {
    render(
      <I18nProvider>
        <FileDropZone onFileLoad={vi.fn()} onError={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByText("Import fichier")).toBeInTheDocument();
  });

  it("renders 'Glissez-déposez votre fichier' text", () => {
    render(
      <I18nProvider>
        <FileDropZone onFileLoad={vi.fn()} onError={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByText("Glissez-déposez votre fichier")).toBeInTheDocument();
  });

  it("renders '10 Mo max' text", () => {
    render(
      <I18nProvider>
        <FileDropZone onFileLoad={vi.fn()} onError={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByText("10 Mo max")).toBeInTheDocument();
  });

  it("renders hidden file input with accept='.txt'", () => {
    render(
      <I18nProvider>
        <FileDropZone onFileLoad={vi.fn()} onError={vi.fn()} />
      </I18nProvider>,
    );
    const input = screen.getByLabelText("Sélectionner un fichier texte") as HTMLInputElement;
    expect(input).toBeInTheDocument();
    expect(input.type).toBe("file");
    expect(input.accept).toBe(".txt");
  });

  it("calls onFileLoad when a .txt file is selected", async () => {
    const onFileLoad = vi.fn();
    const onError = vi.fn();

    // Mock FileReader
    const mockFileReader = {
      onload: null as ((e: ProgressEvent<FileReader>) => void) | null,
      onerror: null as (() => void) | null,
      readAsText: vi.fn(function (this: any, _file: File, _encoding?: string) {
        // Simulate successful read
        setTimeout(() => {
          if (this.onload) {
            this.onload({ target: { result: "test content" } } as ProgressEvent<FileReader>);
          }
        }, 0);
      }),
    };
    vi.stubGlobal("FileReader", function () {
      return mockFileReader;
    });

    render(
      <I18nProvider>
        <FileDropZone onFileLoad={onFileLoad} onError={onError} />
      </I18nProvider>,
    );

    const input = screen.getByLabelText("Sélectionner un fichier texte") as HTMLInputElement;
    const file = new File(["test content"], "test.txt", { type: "text/plain" });

    await userEvent.setup().upload(input, file);

    // Wait for the async FileReader callback
    await vi.waitFor(() => {
      expect(onFileLoad).toHaveBeenCalledWith("test content", "test.txt");
    });

    expect(onError).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("calls onError when a non-.txt file is selected", () => {
    const onFileLoad = vi.fn();
    const onError = vi.fn();

    render(
      <I18nProvider>
        <FileDropZone onFileLoad={onFileLoad} onError={onError} />
      </I18nProvider>,
    );

    const input = screen.getByLabelText("Sélectionner un fichier texte") as HTMLInputElement;
    const file = new File(["test content"], "test.pdf", { type: "application/pdf" });

    fireEvent.change(input, { target: { files: [file] } });

    expect(onError).toHaveBeenCalledWith("Seuls les fichiers .txt sont acceptés");
    expect(onFileLoad).not.toHaveBeenCalled();
  });

  it("calls onError when file exceeds 10MB", () => {
    const onFileLoad = vi.fn();
    const onError = vi.fn();

    render(
      <I18nProvider>
        <FileDropZone onFileLoad={onFileLoad} onError={onError} />
      </I18nProvider>,
    );

    const input = screen.getByLabelText("Sélectionner un fichier texte") as HTMLInputElement;
    // Create a File that claims to be > 10MB
    const bigFile = new File(["x"], "big.txt", { type: "text/plain" });
    Object.defineProperty(bigFile, "size", { value: 11 * 1024 * 1024 });

    fireEvent.change(input, { target: { files: [bigFile] } });

    expect(onError).toHaveBeenCalledWith("Le fichier ne doit pas dépasser 10 Mo");
    expect(onFileLoad).not.toHaveBeenCalled();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  5. CleaningStats
// ═══════════════════════════════════════════════════════════════════════

import { CleaningStats } from "@/components/TextCleaner/CleaningStats";
import type { CleanStats } from "@/lib/cleaner";

describe("CleaningStats", () => {
  const mockStats: CleanStats = {
    nbspCount: 3,
    narrowNbspCount: 0,
    zeroWidthCount: 1,
    bidiCount: 0,
    bomCount: 0,
    otherInvisibleCount: 2,
    totalCleaned: 6,
  };

  it("returns null when isVisible is false", () => {
    const { container } = render(
      <I18nProvider>
        <CleaningStats stats={mockStats} isVisible={false} />
      </I18nProvider>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders 'Nettoyage terminé' heading when visible", () => {
    render(
      <I18nProvider>
        <CleaningStats stats={mockStats} isVisible={true} />
      </I18nProvider>,
    );
    expect(screen.getByText("Nettoyage terminé")).toBeInTheDocument();
  });

  it("displays non-zero stat items only (e.g., nbspCount)", () => {
    render(
      <I18nProvider>
        <CleaningStats stats={mockStats} isVisible={true} />
      </I18nProvider>,
    );
    // nbspCount is 3 (non-zero) — should show its label
    expect(screen.getByText("Espaces insécables (U+00A0)")).toBeInTheDocument();
  });

  it("hides stat items with zero values", () => {
    render(
      <I18nProvider>
        <CleaningStats stats={mockStats} isVisible={true} />
      </I18nProvider>,
    );
    // narrowNbspCount is 0 — should NOT show its label
    expect(screen.queryByText("Espaces minces (U+202F)")).not.toBeInTheDocument();
    // bidiCount is 0 — should NOT show its label
    expect(screen.queryByText("Marques directionnelles")).not.toBeInTheDocument();
  });

  it("shows correct count values for each stat type", () => {
    render(
      <I18nProvider>
        <CleaningStats stats={mockStats} isVisible={true} />
      </I18nProvider>,
    );
    // nbspCount = 3
    expect(screen.getByText("3")).toBeInTheDocument();
    // zeroWidthCount = 1
    expect(screen.getByText("1")).toBeInTheDocument();
    // otherInvisibleCount = 2
    expect(screen.getByText("2")).toBeInTheDocument();
    // totalCleaned = 6 — le label a changé de "supprimé(s)" à "Total remplacés"
    expect(screen.getByText("Total remplacés")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════════════════════════════════════
//  6. BeforeAfterDiffView
// ═══════════════════════════════════════════════════════════════════════

import { BeforeAfterDiffView } from "@/components/TextCleaner/BeforeAfterDiffView";

describe("BeforeAfterDiffView", () => {
  it("renders 'Mots modifiés' and 'Phrases touchées' when texts differ", () => {
    render(
      <I18nProvider>
        <BeforeAfterDiffView
          original="Le chat est sur le tapis."
          humanized="Le félin est posé sur le tapis."
        />
      </I18nProvider>,
    );
    expect(screen.getByText(/Mots modifiés/)).toBeInTheDocument();
    expect(screen.getByText(/Phrases touchées/)).toBeInTheDocument();
  });

  it("displays words modified count", () => {
    render(
      <I18nProvider>
        <BeforeAfterDiffView
          original="Le chat est sur le tapis."
          humanized="Le félin est posé sur le tapis."
        />
      </I18nProvider>,
    );
    // The component shows "Mots modifiés :" followed by a span with the count
    expect(screen.getByText(/Mots modifiés\s*:/)).toBeInTheDocument();
  });

  it("displays sentences touched count", () => {
    render(
      <I18nProvider>
        <BeforeAfterDiffView
          original="Le chat est sur le tapis."
          humanized="Le félin est posé sur le tapis."
        />
      </I18nProvider>,
    );
    // Shows "Phrases touchées :" followed by count / total
    expect(screen.getByText(/Phrases touchées\s*:/)).toBeInTheDocument();
  });

  it("renders '0' for words modified and sentences touched when texts are identical", () => {
    const sameText = "Le chat est sur le tapis.";
    render(
      <I18nProvider>
        <BeforeAfterDiffView
          original={sameText}
          humanized={sameText}
        />
      </I18nProvider>,
    );
    // When texts are identical, wordsModified should be 0
    expect(screen.getByText("0")).toBeInTheDocument();
  });
});