import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";

const { downloadBlobMock, printHTMLMock } = vi.hoisted(() => ({
  downloadBlobMock: vi.fn(),
  printHTMLMock: vi.fn(() => true),
}));

vi.mock("@/lib/utils", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    downloadBlob: downloadBlobMock,
    printHTML: printHTMLMock,
    escapeHtml: (s: string) => s,
  };
});

import React from "react";
import { HumanizeLog } from "../HumanizeLog";
import type { ChangeLog } from "@/hooks/useTextCleaner";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const makeChange = (type = "transition", i = 0): ChangeLog => ({
  type,
  original: `orig-${i}`,
  replacement: `repl-${i}`,
  reason: `reason-${i}`,
} as ChangeLog);

const summary = {
  passes: 2,
  scoreBefore: 80,
  scoreAfter: 30,
  mode: "naturel",
  intensity: "moderate",
  humanScoreTriColor: "humain" as const,
  semanticFidelity: 90,
  zipPyEntropy: 42,
  wordDelta: 3,
  fiveGramBreakage: 0.5,
};

describe("HumanizeLog", () => {
  beforeEach(() => {
    downloadBlobMock.mockClear();
    printHTMLMock.mockClear().mockReturnValue(true);
  });

  it("renders empty state when changeLog is empty", () => {
    wrap(<HumanizeLog changeLog={[]} />);
    expect(screen.getByText("Aucune modification détectée")).toBeInTheDocument();
  });

  it("renders empty state with summary banner", () => {
    wrap(<HumanizeLog changeLog={[]} summary={summary} />);
    expect(screen.getByText("Aucune modification détectée")).toBeInTheDocument();
    expect(screen.getByText("naturel")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("renders grouped changes and counts", () => {
    const changes = [makeChange("transition", 0), makeChange("transition", 1), makeChange("interjection", 2)];
    wrap(<HumanizeLog changeLog={changes} />);
    expect(screen.getByText("Transitions mécaniques remplacées")).toBeInTheDocument();
    expect(screen.getByText("Interjections ajoutées")).toBeInTheDocument();
    // count badges
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("renders original/replacement/reason for each change", () => {
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    expect(screen.getByText("orig-0")).toBeInTheDocument();
    expect(screen.getByText("repl-0")).toBeInTheDocument();
    expect(screen.getByText("reason-0")).toBeInTheDocument();
  });

  it("toggles a group collapsed/expanded", async () => {
    const user = userEvent.setup();
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    const toggleBtn = screen.getByRole("button", { name: /Transitions mécaniques remplacées/ });
    // initially expanded (aria-expanded true)
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
  });

  it("renders summary banner with all telemetry when summary provided", () => {
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} summary={summary} />);
    expect(screen.getByText("naturel")).toBeInTheDocument();
    expect(screen.getByText("80% → 30%")).toBeInTheDocument();
    expect(screen.getByText("moderate")).toBeInTheDocument();
    expect(screen.getByText("90%")).toBeInTheDocument();
    expect(screen.getByText("42/100")).toBeInTheDocument();
    expect(screen.getByText("+3")).toBeInTheDocument();
    expect(screen.getByText("0.5")).toBeInTheDocument();
    expect(screen.getByText("Humain")).toBeInTheDocument();
  });

  it("renders fallback meta for unknown change type", () => {
    const changes = [makeChange("unknown_type", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    expect(screen.getByText("unknown_type")).toBeInTheDocument();
  });

  it("handles wordDelta negative/zero in telemetry", () => {
    const neg = { ...summary, wordDelta: -2 };
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} summary={neg} />);
    expect(screen.getByText("-2")).toBeInTheDocument();
  });

  it("calls downloadBlob on JSON export click", async () => {
    const user = userEvent.setup();
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    await user.click(screen.getByRole("button", { name: /JSON/ }));
    expect(downloadBlobMock).toHaveBeenCalled();
  });

  it("calls printHTML on PDF export click and returns early if false", async () => {
    const user = userEvent.setup();
    printHTMLMock.mockReturnValue(false);
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    await user.click(screen.getByRole("button", { name: /PDF/ }));
    expect(printHTMLMock).toHaveBeenCalled();
    // downloadBlob not called for pdf
  });

  it("calls printHTML on PDF export click success", async () => {
    const user = userEvent.setup();
    printHTMLMock.mockReturnValue(true);
    const changes = [makeChange("transition", 0)];
    wrap(<HumanizeLog changeLog={changes} />);
    await user.click(screen.getByRole("button", { name: /PDF/ }));
    expect(printHTMLMock).toHaveBeenCalled();
  });

  it("renders tri-color hybride and ia", () => {
    for (const tc of ["hybride", "ia"] as const) {
      const s = { ...summary, humanScoreTriColor: tc };
      const { unmount } = wrap(<HumanizeLog changeLog={[makeChange("transition", 0)]} summary={s} />);
      expect(screen.getByText(tc === "hybride" ? "Hybride" : "IA")).toBeInTheDocument();
      unmount();
    }
  });
});
