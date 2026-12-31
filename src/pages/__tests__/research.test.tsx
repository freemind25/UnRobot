import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { I18nProvider } from "@/i18n";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";

if (typeof (globalThis as any).ResizeObserver === "undefined") {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("react-helmet-async", () => ({
  Helmet: ({ children }: any) => <>{children}</>,
  HelmetProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<any>("react-router-dom");
  return { ...actual, Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a> };
});

function wrap(ui: React.ReactElement) {
  return render(
    <HelmetProvider>
      <BrowserRouter>
        <I18nProvider>
          <TooltipProvider>{ui}</TooltipProvider>
        </I18nProvider>
      </BrowserRouter>
    </HelmetProvider>,
  );
}

import Research from "@/pages/Research";

describe("Research page", () => {
  it("renders without crashing", () => {
    wrap(<Research />);
    expect(screen.getAllByText(/Recherche/i).length).toBeGreaterThan(0);
  });

  it("shows all tabs", () => {
    wrap(<Research />);
    expect(screen.getAllByText("Recherche").length).toBeGreaterThan(0);
    expect(screen.getByText("Références")).toBeInTheDocument();
    expect(screen.getByText("Notes & Graphe")).toBeInTheDocument();
    expect(screen.getByText("Manuscrit")).toBeInTheDocument();
    expect(screen.getByText("Statistiques")).toBeInTheDocument();
    expect(screen.getByText("Audit IA")).toBeInTheDocument();
  });
});
