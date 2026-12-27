import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { I18nProvider } from "@/i18n";
import { EssayOutlinePanel } from "../EssayOutlinePanel";

vi.mock("@/lib/essayLab", async () => {
  const actual = await vi.importActual("@/lib/essayLab");
  return {
    ...actual,
    searchWorks: vi.fn(),
  };
});

vi.mock("@/lib/essayPdf", () => ({
  downloadEssayPDF: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { searchWorks } from "@/lib/essayLab";
import { downloadEssayPDF } from "@/lib/essayPdf";
import { toast } from "sonner";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

describe("EssayOutlinePanel Citations search & PDF export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("citations tab: Crossref search shows results and selecting fills source", async () => {
    const user = userEvent.setup();
    (searchWorks as any).mockResolvedValue([
      {
        author: "Ouyang, Fan & Jiao, Pengcheng",
        year: "2021",
        title: "Artificial intelligence in education: The three paradigms",
        container: "Computers and Education: Artificial Intelligence",
        type: "journal-article",
        typeFR: "Article de revue",
      },
    ]);
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Citations/i }));

    const input = screen.getByPlaceholderText(/Titre, auteur, mot-clé…/i);
    await user.type(input, "artificial intelligence education");
    await user.click(screen.getByRole("button", { name: /Rechercher/i }));

    await waitFor(() => {
      expect(screen.getByText(/Artificial intelligence in education: The three paradigms/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Artificial intelligence in education: The three paradigms/i }));

    const authorField = screen.getByPlaceholderText(/Auteur\(s\)/i) as HTMLInputElement;
    expect(authorField.value).toBe("Ouyang, Fan & Jiao, Pengcheng");
    const titleField = screen.getByDisplayValue(/Artificial intelligence in education: The three paradigms/i) as HTMLInputElement;
    expect(titleField).toBeInTheDocument();
  });

  it("citations tab: search error is shown when Crossref fails", async () => {
    const user = userEvent.setup();
    (searchWorks as any).mockRejectedValue(new Error("Network down"));
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Citations/i }));

    const input = screen.getByPlaceholderText(/Titre, auteur, mot-clé…/i);
    await user.type(input, "some query");
    await user.click(screen.getByRole("button", { name: /Rechercher/i }));

    await waitFor(() => {
      expect(screen.getByText(/Network down/i)).toBeInTheDocument();
    });
  });

  it("essay generator: PDF export button calls downloadEssayPDF", async () => {
    const user = userEvent.setup();
    (downloadEssayPDF as any).mockResolvedValue(undefined);
    wrap(<EssayOutlinePanel initialSubject="IA et éducation" />);
    await user.click(screen.getByRole("button", { name: /Générer essai/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Exporter en PDF/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Exporter en PDF/i }));

    await waitFor(() => {
      expect(downloadEssayPDF).toHaveBeenCalledTimes(1);
    });
    const call = (downloadEssayPDF as any).mock.calls[0];
    expect(call[0]).toHaveProperty("essay");
    expect(call[0]).toHaveProperty("bibliography");
    expect(call[1]).toBe("IA et éducation");
  });

  it("essay generator: PDF export shows visible error message on failure", async () => {
    const user = userEvent.setup();
    (downloadEssayPDF as any).mockRejectedValue(new Error("PDF boom"));
    wrap(<EssayOutlinePanel initialSubject="IA et éducation" />);
    await user.click(screen.getByRole("button", { name: /Générer essai/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Exporter en PDF/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Exporter en PDF/i }));

    await waitFor(() => {
      expect(downloadEssayPDF).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent("PDF boom");
      expect(toast.error).toHaveBeenCalledWith("PDF boom");
    });
  });
});