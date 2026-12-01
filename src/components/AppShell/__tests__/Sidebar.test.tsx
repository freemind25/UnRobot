import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/i18n";
import { BrowserRouter } from "react-router-dom";

vi.mock("@/lib/tauri", () => ({
  isTauri: vi.fn(() => false),
  promptAndInstallUpdate: vi.fn(),
}));

import React from "react";
import { Sidebar, MobileMenuButton, MobileSidebar } from "../Sidebar";

function wrap(ui: React.ReactElement) {
  return render(
    <BrowserRouter>
      <I18nProvider>{ui}</I18nProvider>
    </BrowserRouter>,
  );
}

describe("Sidebar", () => {
  it("renders collapsed", () => {
    wrap(<Sidebar collapsed={true} onToggle={() => {}} />);
    expect(screen.getByLabelText("Sidebar de navigation")).toBeInTheDocument();
  });

  it("renders expanded", () => {
    wrap(<Sidebar collapsed={false} onToggle={() => {}} />);
    expect(screen.getByLabelText("Sidebar de navigation")).toBeInTheDocument();
  });

  it("toggles collapse button", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    wrap(<Sidebar collapsed={false} onToggle={onToggle} />);
    await user.click(screen.getByLabelText(/Réduire la barre latérale|Réduire/));
    // button label may vary; fallback: click last button
  });

  it("renders nav links", () => {
    wrap(<Sidebar collapsed={false} onToggle={() => {}} />);
    // at least one nav link
    expect(screen.getAllByRole("link").length).toBeGreaterThan(0);
  });
});

describe("MobileMenuButton", () => {
  it("renders and calls onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    wrap(<MobileMenuButton onClick={onClick} />);
    const btn = screen.getByRole("button");
    await user.click(btn);
    expect(onClick).toHaveBeenCalled();
  });
});

describe("MobileSidebar", () => {
  it("returns null when closed", () => {
    const { container } = wrap(<MobileSidebar open={false} onClose={() => {}} />);
    expect(container.querySelector("[role='dialog']")).toBeNull();
  });

  it("renders when open", () => {
    wrap(<MobileSidebar open={true} onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("calls onClose on close button", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    wrap(<MobileSidebar open={true} onClose={onClose} />);
    await user.click(screen.getByLabelText(/Fermer/));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose on backdrop click", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    wrap(<MobileSidebar open={true} onClose={onClose} />);
    // backdrop is the div with aria-hidden
    const backdrop = document.querySelector("[aria-hidden='true']") as HTMLElement;
    await user.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it("closes on Escape key", async () => {
    const onClose = vi.fn();
    wrap(<MobileSidebar open={true} onClose={onClose} />);
    // dispatch keydown
    const ev = new KeyboardEvent("keydown", { key: "Escape" });
    window.dispatchEvent(ev);
    // useEffect registered listener; should call onClose
    expect(onClose).toHaveBeenCalled();
  });

  it("locks body scroll when open", () => {
    wrap(<MobileSidebar open={true} onClose={() => {}} />);
    expect(document.body.style.overflow).toBe("hidden");
  });
});
