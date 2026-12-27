import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { I18nProvider } from "@/i18n";
import { EssayOutlinePanel } from "../EssayOutlinePanel";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

describe("EssayOutlinePanel Phase 2 & 3", () => {
  it("citations tab: formats all six styles", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Citations/i }));
    await user.click(screen.getByRole("button", { name: /Formatter dans les 6 styles/i }));
    expect(screen.getByText("APA")).toBeInTheDocument();
    expect(screen.getByText("MLA")).toBeInTheDocument();
    expect(screen.getByText("Chicago")).toBeInTheDocument();
    expect(screen.getByText("Harvard")).toBeInTheDocument();
    expect(screen.getByText("IEEE")).toBeInTheDocument();
    expect(screen.getByText("Vancouver")).toBeInTheDocument();
  });

  it("citations tab: edits source fields and formats", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Citations/i }));
    const author = screen.getByPlaceholderText(/Auteur\(s\)/i);
    await user.clear(author);
    await user.type(author, "Dupont, Marie");
    await user.click(screen.getByRole("button", { name: /Formatter dans les 6 styles/i }));
    expect(screen.getAllByText(/Dupont, Marie/).length).toBeGreaterThan(0);
  });

  it("outline tab: generates outline with type/tone prefixes", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel initialType="Essai argumentatif" initialTone="Critique" initialLength="short" />);
    await user.click(screen.getByRole("button", { name: /Générer l’outline/i }));
    expect(screen.getByText(/Outline suggéré/i)).toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => /Argumenter/i.test(li.textContent || ""))).toBe(true);
    expect(items.some((li) => /angle critique/i.test(li.textContent || ""))).toBe(true);
  });

  it("essay generator: generates essay text and bibliography", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel initialSubject="L'impact de l'intelligence artificielle sur l'éducation" />);
    await user.click(screen.getByRole("button", { name: /Générer essai/i }));
    expect(screen.getByText(/mots •/i)).toBeInTheDocument();
    expect(screen.getByText(/paragraphes/i)).toBeInTheDocument();
    expect(screen.getByText(/Bibliographie —/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Dupont, Marie/i).length).toBeGreaterThan(0);
  });

  it("essay generator: uses demo sources when Crossref is off", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel initialSubject="IA et éducation" />);
    await user.click(screen.getByRole("button", { name: /Générer essai/i }));
    expect(screen.getByText(/démo/i)).toBeInTheDocument();
  });

  it("detector tab: shows AutoHumanizer button when AI segments exist", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Détecteur/i }));
    const textarea = screen.getByPlaceholderText(/Texte à analyser…/i);
    await user.clear(textarea);
    await user.type(
      textarea,
      "En conclusion, cette analyse révèle des arguments convergents. Cette évolution constitue une opportunité majeure."
    );
    await user.click(screen.getByRole("button", { name: /Analyser par segments/i }));
    expect(screen.getByRole("button", { name: /AutoHumanizer — réécrire les segments IA/i })).toBeInTheDocument();
  });

  it("detector tab: AutoHumanizer produces a report", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Détecteur/i }));
    const textarea = screen.getByPlaceholderText(/Texte à analyser…/i);
    await user.clear(textarea);
    await user.type(
      textarea,
      "En conclusion, cette analyse révèle des arguments convergents. Cette évolution constitue une opportunité majeure."
    );
    await user.click(screen.getByRole("button", { name: /Analyser par segments/i }));
    await user.click(screen.getByRole("button", { name: /AutoHumanizer — réécrire les segments IA/i }));
    expect(screen.getByText(/AutoHumanizer — rapport/i)).toBeInTheDocument();
    expect(screen.getByText(/Signal IA pondéré/i)).toBeInTheDocument();
    expect(screen.getByText(/segments humains intacts/i)).toBeInTheDocument();
  });

  it("paraphrase tab: exposes the engine selector", async () => {
    const user = userEvent.setup();
    wrap(<EssayOutlinePanel />);
    await user.click(screen.getByRole("button", { name: /Paraphraseur/i }));
    expect(screen.getByRole("option", { name: /Auto · meilleur score IA/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Structure · acteur\/action/i })).toBeInTheDocument();
  });
});