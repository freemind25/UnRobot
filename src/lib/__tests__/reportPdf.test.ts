import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AIAnalysisResult } from "../textAnalysis";
import type { HumanizeStats } from "../humanizer";
import { analyzeText } from "../textAnalysis";
import { downloadReportPDFNative, saveOwnerInfo, type ModuleContribution } from "../reportPdf";

// ── Mocks ───────────────────────────────────────────────────────────────────
// jsPDF est importé dynamiquement par le module : on remplace la classe par un
// double qui n'enregistre que le texte dessiné, la pagination et la sortie —
// tout le reste de l'API de dessin n'a pas besoin d'être observé.

const mock = vi.hoisted(() => {
  class MockJsPDF {
    internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
    texts: string[] = [];
    pageCount = 1;
    setPageCalls = 0;
    outputKind = "";

    constructor(public options?: unknown) {
      mock.docs.push(this);
    }

    // API de dessin : volontairement inerte.
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    setDrawColor() {}
    setLineWidth() {}
    line() {}
    rect() {}
    roundedRect() {}
    circle() {}

    text(t: string) { this.texts.push(t); }
    /** Largeur indépendante de la police : suffit pour le retour à la ligne. */
    getTextWidth(t: string) { return t.length * 4; }
    addPage() { this.pageCount += 1; }
    getNumberOfPages() { return this.pageCount; }
    setPage() { this.setPageCalls += 1; }
    output(kind: string) {
      this.outputKind = kind;
      return new Blob(["%PDF-1.4"], { type: "application/pdf" });
    }
  }

  return {
    docs: [] as InstanceType<typeof MockJsPDF>[],
    MockJsPDF,
    downloadBlob: vi.fn(),
    toast: { success: vi.fn() },
    model: { state: "ready" as string, info: null as unknown },
  };
});

vi.mock("jspdf", () => ({ jsPDF: mock.MockJsPDF }));
vi.mock("sonner", () => ({ toast: mock.toast }));
vi.mock("../ml/modelService", () => ({
  getModelState: () => mock.model.state,
  getModelInfo: () => mock.model.info,
}));
vi.mock("../utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils")>();
  return { ...actual, downloadBlob: mock.downloadBlob };
});

// ── Fixtures ────────────────────────────────────────────────────────────────

const BASE_TEXT =
  "Les systemes de detection automatique analysent la structure des phrases et la distribution du vocabulaire. " +
  "Un texte humain presente generalement une variation de longueur plus marquee entre ses phrases successives. " +
  "Le modele compare ensuite ces mesures avec les profils de reference construits sur de grands corpus. " +
  "Cette approche reste locale : aucun texte n'est transmis a un serveur distant pendant l'analyse. ";

const LONG_TEXT = BASE_TEXT.repeat(8);

function buildAnalysis(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return { ...analyzeText(LONG_TEXT), ...overrides };
}

function buildDetails(count: number): AIAnalysisResult["details"] {
  const severities = ["high", "medium", "low"] as const;
  return Array.from({ length: count }, (_, i) => ({
    category: `Categorie ${i}`,
    issue: `${"Un probleme de style particulierement long a detailler ".repeat(3)}n°${i}`,
    severity: severities[i % severities.length],
  }));
}

function buildContributions(count: number): ModuleContribution[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `mod-${i}`,
    label: i === 0
      ? "Un libelle de module volontairement tres long pour forcer la troncature"
      : `Module ${i}`,
    score: i === 0 ? 82 : i === 1 ? 52 : 12,
    weight: 0.1,
    contribution: i === 0 ? 6.4 : i === 1 ? -3.2 : i === 2 ? 0 : 0.1,
  }));
}

const HUMANIZE: HumanizeStats = {
  humanizedText: "texte humanise",
  modificationsCount: 14,
  changeLog: [],
  passes: 2,
  scoreBefore: 71,
  scoreAfter: 24,
  mode: "naturel",
  intensity: "moderate",
  zipPyEntropy: 63,
  humanScoreTriColor: "humain",
  semanticFidelity: 91,
  wordDelta: 9,
  fiveGramBreakage: 4,
};

function lastDoc() {
  return mock.docs[mock.docs.length - 1];
}

// ── Tests ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  mock.docs.length = 0;
  mock.downloadBlob.mockClear();
  mock.toast.success.mockClear();
  localStorage.clear();
  mock.model.state = "ready";
  mock.model.info = { name: "Modele de secours", version: "2", source: "builtin" };
});

describe("downloadReportPDFNative", () => {
  it("renders the full report and downloads the PDF", async () => {
    localStorage.setItem(
      "unrobot-owner-info",
      JSON.stringify({ name: "Unite Qualite", email: "qa@example.org", reference: "RAP-2026-001" }),
    );

    const analysis = buildAnalysis({
      score: 82,
      patternCount: 7,
      details: buildDetails(20),
      classificationLabel: "Texte genere par IA",
      styleFingerprint: {
        sentenceLength: 14.5,
        vocabularyDensity: 0.62,
        connectorRate: 0.1234,
        repetitionRate: 0.031,
        complexity: 5.2,
        personalMarkers: 0.42,
      },
      gptZero: {
        paraphraseShield: {
          score: 71,
          bypassDetected: true,
          signals: [
            { name: "Homoglyphes", detected: true, score: 60, description: "", positions: [] },
            { name: "Caracteres invisibles", detected: false, score: 0, description: "", positions: [] },
          ],
        },
      } as unknown as AIAnalysisResult["gptZero"],
    });

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: LONG_TEXT,
      analysis,
      humanize: HUMANIZE,
      moduleContributions: buildContributions(30),
    });

    const doc = lastDoc();
    const text = doc.texts;

    expect(doc.options).toMatchObject({ orientation: "portrait", unit: "mm", format: "a4" });
    expect(text).toContain("Rapport d'Analyse IA");
    expect(text.some((t) => t.includes("Proprietaire : Unite Qualite | qa@example.org"))).toBe(true);
    expect(text.some((t) => t.includes("Reference : RAP-2026-001"))).toBe(true);
    expect(text.some((t) => t.includes("AVERTISSEMENT — Mode de secours actif"))).toBe(true);
    expect(text.some((t) => t.includes("ALERTTE CONTOURNEMENT"))).toBe(true);
    expect(text.some((t) => t.includes("Signaux actifs : Homoglyphes"))).toBe(true);
    expect(text).toContain("Decomposition du Score");
    expect(text).toContain("Total composite");
    expect(text).toContain("Detail des Scores LIC");
    expect(text).toContain("Humanisation");
    expect(text.some((t) => t.includes("Variation de mots : +9"))).toBe(true);
    expect(text).toContain("Empreinte de Style");
    expect(text).toContain("Classification");
    expect(text).toContain("Texte genere par IA");
    expect(text).toContain("Problemes detectes (20)");
    expect(text).toContain("Texte analyse");
    expect(text).toContain("Forte suspicion IA");

    // Pagination : plusieurs pages, chacune avec son en-tete/pied de page.
    expect(doc.pageCount).toBeGreaterThan(1);
    expect(text.filter((t) => t === `Page ${doc.pageCount}/${doc.pageCount}`)).toHaveLength(doc.pageCount);
    expect(doc.setPageCalls).toBe(doc.pageCount);

    // Les libelles trop longs sont tronques.
    expect(text.some((t) => t.includes(".."))).toBe(true);

    expect(mock.downloadBlob).toHaveBeenCalledOnce();
    const [blob, filename] = mock.downloadBlob.mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(filename).toBe("rapport-unrobot-RAP-2026-001.pdf");
    expect(doc.outputKind).toBe("blob");
    expect(mock.toast.success).toHaveBeenCalledWith("Rapport PDF telecharge");
  });

  it("truncates an excerpt longer than 1500 characters", async () => {
    const analysis = buildAnalysis({ score: 30, details: [] });

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: "Phrase de remplissage pour depasser la limite de l'extrait. ".repeat(40),
      analysis,
      humanize: null,
    });

    expect(lastDoc().texts.some((t) => t.endsWith("..."))).toBe(true);
  });

  it("uses the built-in defaults when no analysis and no owner are stored", async () => {
    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: "Texte court sans ponctuation finale",
      analysis: null,
      humanize: null,
    });

    const text = lastDoc().texts;

    expect(text.some((t) => t.includes("Aucune analyse disponible"))).toBe(true);
    expect(text.some((t) => t.includes("Proprietaire : Utilisateur UnRobot"))).toBe(true);
    expect(text.some((t) => t.startsWith("Reference : UR-"))).toBe(true);
    // Le bandeau de mode de secours depend du modele, pas de l'analyse.
    expect(text.some((t) => t.includes("AVERTISSEMENT"))).toBe(true);
    expect(text).not.toContain("Humanisation");
    // Texte court : pas de troncature de l'extrait.
    expect(text.some((t) => t.endsWith("..."))).toBe(false);
    expect(mock.downloadBlob).toHaveBeenCalledOnce();
  });

  it("prints the active model version when the ONNX model is loaded", async () => {
    mock.model.state = "loading";
    mock.model.info = { name: "XGBoost", version: "3", source: "onnx" };

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: buildAnalysis({ score: 50 }),
      humanize: null,
      moduleContributions: [],
    });

    const text = lastDoc().texts;
    expect(text.some((t) => t.includes("Modele : XGBoost (v3)"))).toBe(true);
    expect(text.some((t) => t.includes("Suspicion moderee"))).toBe(true);
    expect(text).not.toContain("Decomposition du Score");
  });

  it("omits the model banner when no model info is available", async () => {
    mock.model.state = "idle";
    mock.model.info = null;

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: buildAnalysis({ score: 12 }),
      humanize: { ...HUMANIZE, wordDelta: -3 },
    });

    const text = lastDoc().texts;
    expect(text.some((t) => t.includes("Modele :"))).toBe(false);
    expect(text.some((t) => t.includes("AVERTISSEMENT"))).toBe(false);
    expect(text.some((t) => t.includes("Ecriture humaine probable"))).toBe(true);
    expect(text.some((t) => t.includes("Variation de mots : -3"))).toBe(true);
  });

  it("falls back to the default owner when the stored JSON is invalid", async () => {
    localStorage.setItem("unrobot-owner-info", "{pas du json");

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: null,
      humanize: null,
    });

    const text = lastDoc().texts;
    expect(text.some((t) => t.includes("Proprietaire : Utilisateur UnRobot"))).toBe(true);
    // Le pied de page n'affiche pas le nom par defaut.
    expect(text.filter((t) => t === "Utilisateur UnRobot")).toHaveLength(0);
  });
});

describe("saveOwnerInfo", () => {
  it("merges partial fields with the stored owner", () => {
    localStorage.setItem("unrobot-owner-info", JSON.stringify({ name: "Service", email: "s@example.org" }));

    saveOwnerInfo({ reference: "RAP-2026-042" });

    expect(JSON.parse(localStorage.getItem("unrobot-owner-info")!)).toEqual({
      name: "Service",
      email: "s@example.org",
      reference: "RAP-2026-042",
    });
  });

  it("ignores storage failures", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });

    expect(() => saveOwnerInfo({ name: "X" })).not.toThrow();

    spy.mockRestore();
  });
});
