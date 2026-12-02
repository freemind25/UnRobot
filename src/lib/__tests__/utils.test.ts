import { describe, it, expect, afterEach, vi } from "vitest";
import { cn, escapeHtml, splitSentences, clampScore, downloadBlob, printHTML } from "../utils";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("utils", () => {
  describe("cn", () => {
    it("joins class names and drops falsy values", () => {
      const hidden = false;
      expect(cn("a", "b")).toBe("a b");
      expect(cn("a", hidden && "b", undefined, null, "c")).toBe("a c");
    });

    it("lets later tailwind classes win", () => {
      expect(cn("p-2", "p-4")).toBe("p-4");
      expect(cn("px-2 py-1", "p-4")).toBe("p-4");
    });
  });

  describe("escapeHtml", () => {
    it("escapes every HTML-significant character", () => {
      expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
        "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
      );
    });

    it("leaves plain text untouched", () => {
      expect(escapeHtml("texte sans danger")).toBe("texte sans danger");
    });
  });

  describe("splitSentences", () => {
    it("splits on Latin terminators and trims segments", () => {
      expect(splitSentences("  Bonjour.  Comment ça va? Oui!  ")).toEqual([
        "Bonjour",
        "Comment ça va",
        "Oui",
      ]);
    });

    it("treats Arabic question marks, semicolons and ellipses as separators", () => {
      expect(splitSentences("مرحبا؟ نعم؛ حسنا. Fin…")).toEqual([
        "مرحبا",
        "نعم",
        "حسنا",
        "Fin",
      ]);
    });

    it("returns an empty array for blank text", () => {
      expect(splitSentences("   ")).toEqual([]);
      expect(splitSentences("...")).toEqual([]);
    });
  });

  describe("clampScore", () => {
    it("clamps to [0, 100] and rounds", () => {
      expect(clampScore(-5)).toBe(0);
      expect(clampScore(0)).toBe(0);
      expect(clampScore(42.6)).toBe(43);
      expect(clampScore(100)).toBe(100);
      expect(clampScore(105)).toBe(100);
    });
  });

  describe("downloadBlob", () => {
    it("creates a link, clicks it, cleans up and revokes the URL", () => {
      const createObjectURL = vi.fn(() => "blob:mock");
      const revokeObjectURL = vi.fn();
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = revokeObjectURL;
      const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

      downloadBlob(new Blob(["contenu"]), "rapport.txt");

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(click).toHaveBeenCalledTimes(1);
      expect(document.querySelector("a")).toBeNull();
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
    });

    it("sets the download name on the link", () => {
      URL.createObjectURL = vi.fn(() => "blob:mock");
      URL.revokeObjectURL = vi.fn();
      let downloaded: string | undefined;
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
        downloaded = this.download;
      });

      downloadBlob(new Blob(["x"]), "export.csv");

      expect(downloaded).toBe("export.csv");
    });
  });

  describe("printHTML", () => {
    it("returns false when the popup is blocked", () => {
      vi.spyOn(window, "open").mockReturnValue(null);
      expect(printHTML("<p>x</p>")).toBe(false);
    });

    it("writes the document and reports success", () => {
      const write = vi.fn();
      const doc = { open: vi.fn(), write, close: vi.fn() };
      vi.spyOn(window, "open").mockReturnValue({ document: doc } as unknown as Window);

      expect(printHTML("<p>à imprimer</p>")).toBe(true);
      expect(doc.open).toHaveBeenCalledTimes(1);
      expect(write).toHaveBeenCalledWith("<p>à imprimer</p>");
      expect(doc.close).toHaveBeenCalledTimes(1);
    });
  });
});
