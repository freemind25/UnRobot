import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { I18nProvider } from "@/i18n";
import { EssayOutlinePanel } from "../EssayOutlinePanel";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

describe("EssayOutlinePanel", () => {
  it("renders the outline tab by default", () => {
    wrap(<EssayOutlinePanel />);
    expect(screen.getByText("Générateur d’outline d’essai")).toBeInTheDocument();
  });

  it("generates an outline when clicking the button", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Générer l’outline/i }));
    expect(screen.getByText(/Outline suggéré/i)).toBeInTheDocument();
  });

  it("type changes the generated outline prefix", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel initialType="Dissertation" />);
    const selects = screen.getAllByRole("combobox");
    // Type is the first select
    await user.selectOptions(selects[0], "Dissertation");
    await user.click(screen.getByRole("button", { name: /Générer l’outline/i }));
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => /Analyser/.test(li.textContent || ""))).toBe(true);
  });

  it("tone changes the generated outline suffix", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    const selects = screen.getAllByRole("combobox");
    // Tone is the third select (Type, Longueur, Ton)
    await user.selectOptions(selects[2], "Critique");
    await user.click(screen.getByRole("button", { name: /Générer l’outline/i }));
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => /angle critique/.test(li.textContent || ""))).toBe(true);
  });

  it("paraphrase tab works", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Paraphraseur/i }));
    const textarea = screen.getByPlaceholderText(/Texte à paraphraser/i);
    await user.type(textarea, "chaque étudiant");
    await user.click(screen.getByRole("button", { name: /Paraphraser/i }));
    expect(screen.getByText(/substitution/i)).toBeInTheDocument();
  });

  it("detector tab works", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Détecteur/i }));
    await user.click(screen.getByRole("button", { name: /Analyser par segments/i }));
    expect(screen.getAllByText(/IA/).length).toBeGreaterThan(0);
  });
});
