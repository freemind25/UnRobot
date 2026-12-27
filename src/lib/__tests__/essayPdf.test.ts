import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateEssay } from "../essayLab";

vi.mock("../utils", () => ({
  downloadBlob: vi.fn(),
}));

import { downloadBlob } from "../utils";
import { downloadEssayPDF } from "../essayPdf";

describe("essayPdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates a PDF and calls downloadBlob with a Blob", async () => {
    const result = await generateEssay({
      topic: "IA et éducation",
      type: "Essai argumentatif",
      length: "short",
      tone: "Académique neutre",
      style: "APA",
      useCrossref: false,
    });
    await downloadEssayPDF(result, "IA et éducation");
    expect(downloadBlob).toHaveBeenCalledTimes(1);
    const [blob, filename] = (downloadBlob as any).mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe("application/pdf");
    expect(filename).toMatch(/^essai-.*\.pdf$/);
  });

  it("PDF blob contains essay text content", async () => {
    const result = await generateEssay({
      topic: "IA et éducation",
      type: "Essai argumentatif",
      length: "short",
      tone: "Académique neutre",
      style: "APA",
      useCrossref: false,
    });
    await downloadEssayPDF(result, "IA et éducation");
    const [blob] = (downloadBlob as any).mock.calls[0];
    // Read blob as arrayBuffer and convert to text to check for content markers
    const buf = await blob.arrayBuffer();
    const text = new TextDecoder("latin1").decode(buf);
    // jsPDF embeds text streams; check for a known word from the essay
    expect(text).toContain("Introduction");
    expect(text).toContain("Bibliographie");
    expect(text.length).toBeGreaterThan(1000);
  });
});