import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { AIAnalysisResult } from "../textAnalysis";
import type { HumanizeStats } from "../humanizer";
import { analyzeText } from "../textAnalysis";
import { downloadReportPDFNative, saveOwnerInfo, type ModuleContribution } from "../reportPdf";

// ── Mocks ───────────────────────────────────────────────────────────────────
// jsPDF est importé dynamiquement par le module : on remplace la classe par un
// double qui enregistre les appels de dessin, ce qui permet de vérifier le
// contenu du document sans générer de vrai PDF.

const pdfMock = vi.hoisted(() => {
  class MockJsPDF {
    internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
    calls: string[] = [];
    pages: number[] = [1];
    fontSize = 10;

    constructor(public options?: unknown) {
      pdfMock.instances.push(this);
    }

    setFont(family?: string, style?: string) { this.calls.push(`setFont:${family}:${style}`); return this; }
    setFontSize(size: number) { this.fontSize = size; this.calls.push(`setFontSize:${size}`); return this; }
    setTextColor(...args: unknown[]) { this.calls.push(`setTextColor:${args.join(",")}`); return this; }
    setFillColor(...args: unknown[]) { this.calls.push(`setFillColor:${args.join(",")}`); return this; }
    setDrawColor(...args: unknown[]) { this.calls.push(`setDrawColor:${args.join(",")}`); return this; }
    setLineWidth(w: number) { this.calls.push(`setLineWidth:${w}`); return this; }
    line() { this.calls.push("line"); return this; }
    rect() { this.calls.push("rect"); return this; }
    roundedRect() { this.calls.push("roundedRect"); return this; }
    circle() { this.calls.push("circle"); return this; }
    text(t: string) { this.calls.push(`text:${t}`); return this; }
    getTextWidth(t: string) { return t.length * this.fontSize * 0.5; }
    addPage() { this.pages.push(this.pages.length + 1); this.calls.push("addPage"); return this; }
    getNumberOfPages() { return this.pages.length; }
    setPage(p: number) { this.calls.push(`setPage:${p}`); return this; }
    output(kind: string) {
      this.calls.push(`output:${kind}`);
      return new Blob(["%PDF-1.4"], { type: "application/pdf" });
    }
  }
  return { instances: [] as InstanceType<typeof MockJsPDF>[], MockJsPDF };
});

const downloadBlobMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const modelMock = vi.hoisted(() => ({
  state: "ready" as string,
  info: null as unknown,
}));

vi.mock("jspdf", () => ({ jsPDF: pdfMock.MockJsPDF }));
vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("../ml/modelService", () => ({
  getModelState: () => modelMock.state,
  getModelInfo: () => modelMock.info,
}));
vi.mock("../utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../utils")>();
  return { ...actual, downloadBlob: downloadBlobMock };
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
  wordDelta: -7,
  fiveGramBreakage: 4,
};

function lastDoc() {
  return pdfMock.instances[pdfMock.instances.length - 1];
}

function texts(doc: { calls: string[] }): string[] {
  return doc.calls.filter((c) => c.startsWith("text:")).map((c) => c.slice(5));
}

// ── Tests ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  pdfMock.instances.length = 0;
  downloadBlobMock.mockClear();
  toastMock.success.mockClear();
  localStorage.clear();
  modelMock.state = "ready";
  modelMock.info = { name: "Modele de secours", version: "2", source: "builtin" };
});

afterEach(() => {
  localStorage.clear();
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
      analysis: analysis ?? null,
      humanize: { ...HUMANIZE, wordDelta: 9 },
      moduleContributions: buildContributions(30),
    });

    const doc = lastDoc();
    const content = texts(doc);

    expect(doc.options).toMatchObject({ orientation: "portrait", unit: "mm", format: "a4" });
    expect(content).toContain("Rapport d'Analyse IA");
    expect(content.some((t) => t.includes("Proprietaire : Unite Qualite | qa@example.org"))).toBe(true);
    expect(content.some((t) => t.includes("Reference : RAP-2026-001"))).toBe(true);
    expect(content.some((t) => t.includes("AVERTISSEMENT — Mode de secours actif"))).toBe(true);
    expect(content.some((t) => t.includes("ALERTTE CONTOURNEMENT"))).toBe(true);
    expect(content.some((t) => t.includes("Signaux actifs : Homoglyphes"))).toBe(true);
    expect(content).toContain("Decomposition du Score");
    expect(content).toContain("Total composite");
    expect(content).toContain("Detail des Scores LIC");
    expect(content).toContain("Humanisation");
    expect(content.some((t) => t.includes("Variation de mots : +9"))).toBe(true);
    expect(content).toContain("Empreinte de Style");
    expect(content).toContain("Classification");
    expect(content).toContain("Texte genere par IA");
    expect(content).toContain("Problemes detectes (20)");
    expect(content).toContain("Texte analyse");
    expect(content).toContain("Forte suspicion IA");

    // Pagination : plusieurs pages, chacune avec son en-tete/pied de page.
    expect(doc.pages.length).toBeGreaterThan(1);
    const totalPages = doc.pages.length;
    expect(content.filter((t) => t === `Page ${totalPages}/${totalPages}`)).toHaveLength(totalPages);
    expect(doc.calls.filter((c) => c.startsWith("setPage:"))).toHaveLength(totalPages);

    // Les libelles trop longs sont tronques.
    expect(content.some((t) => t.includes(".."))).toBe(true);

    expect(downloadBlobMock).toHaveBeenCalledOnce();
    const [blob, filename] = downloadBlobMock.mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(filename).toBe("rapport-unrobot-RAP-2026-001.pdf");
    expect(toastMock.success).toHaveBeenCalledWith("Rapport PDF telecharge");
    expect(doc.calls).toContain("output:blob");
  });

  it("truncates an excerpt longer than 1500 characters", async () => {
    const analysis = buildAnalysis({ score: 30, details: [] });

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: "Phrase de remplissage pour depasser la limite de l'extrait. ".repeat(40),
      analysis,
      humanize: null,
    });

    const content = texts(lastDoc());
    expect(content.some((t) => t.endsWith("..."))).toBe(true);
  });

  it("uses the built-in defaults when no analysis and no owner are stored", async () => {
    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: "Texte court sans ponctuation finale",
      analysis: null,
      humanize: null,
    });

    const content = texts(lastDoc());

    expect(content.some((t) => t.includes("Aucune analyse disponible"))).toBe(true);
    expect(content.some((t) => t.includes("Proprietaire : Utilisateur UnRobot"))).toBe(true);
    expect(content.some((t) => t.startsWith("Reference : UR-"))).toBe(true);
    // Le bandeau de mode de secours depend du modele, pas de l'analyse.
    expect(content.some((t) => t.includes("AVERTISSEMENT"))).toBe(true);
    expect(content).not.toContain("Humanisation");
    // Texte court : pas de troncature de l'extrait.
    expect(content.some((t) => t.endsWith("..."))).toBe(false);
    expect(downloadBlobMock).toHaveBeenCalledOnce();
  });

  it("prints the active model version when the ONNX model is loaded", async () => {
    modelMock.state = "loading";
    modelMock.info = { name: "XGBoost", version: "3", source: "onnx" };

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: buildAnalysis({ score: 50 }),
      humanize: null,
      moduleContributions: [],
    });

    const content = texts(lastDoc());
    expect(content.some((t) => t.includes("Modele : XGBoost (v3)"))).toBe(true);
    expect(content.some((t) => t.includes("Suspicion moderee"))).toBe(true);
    expect(content).not.toContain("Decomposition du Score");
  });

  it("omits the model banner when no model info is available", async () => {
    modelMock.state = "idle";
    modelMock.info = null;

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: buildAnalysis({ score: 12 }),
      humanize: { ...HUMANIZE, wordDelta: -3 },
    });

    const content = texts(lastDoc());
    expect(content.some((t) => t.includes("Modele :"))).toBe(false);
    expect(content.some((t) => t.includes("AVERTISSEMENT"))).toBe(false);
    expect(content.some((t) => t.includes("Ecriture humaine probable"))).toBe(true);
    expect(content.some((t) => t.includes("Variation de mots : -3"))).toBe(true);
  });

  it("falls back to the default owner when the stored JSON is invalid", async () => {
    localStorage.setItem("unrobot-owner-info", "{pas du json");

    await downloadReportPDFNative({
      generatedAt: "2026-03-04T10:30:00.000Z",
      text: BASE_TEXT,
      analysis: null,
      humanize: null,
    });

    const content = texts(lastDoc());
    expect(content.some((t) => t.includes("Proprietaire : Utilisateur UnRobot"))).toBe(true);
    // Le pied de page n'affiche pas le nom par defaut.
    expect(content.filter((t) => t === "Utilisateur UnRobot")).toHaveLength(0);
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
