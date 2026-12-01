import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import WaterfallChart from "../WaterfallChart";

const contributions = [
  { id: "a", label: "Module A", score: 80, weight: 0.5, contribution: 2.5 },
  { id: "b", label: "Module B", score: 40, weight: 0.3, contribution: -1.2 },
  { id: "c", label: "Module C", score: 10, weight: 0.2, contribution: 0.4 },
];

describe("WaterfallChart", () => {
  it("renders with contributions", () => {
    const { container } = render(<WaterfallChart contributions={contributions} />);
    expect(container).toBeTruthy();
    expect(screen.getByText("Contributions des modules")).toBeInTheDocument();
  });

  it("renders positive total with + sign", () => {
    render(<WaterfallChart contributions={contributions} />);
    // total = 2.5 -1.2 +0.4 = 1.7
    expect(screen.getByText(/\+1\.70/)).toBeInTheDocument();
  });

  it("renders negative total", () => {
    const neg = [{ id: "x", label: "X", score: 10, weight: 0.5, contribution: -3.0 }];
    render(<WaterfallChart contributions={neg} />);
    expect(screen.getByText(/-3\.00/)).toBeInTheDocument();
  });

  it("renders zero total", () => {
    const zero = [
      { id: "x", label: "X", score: 50, weight: 0.5, contribution: 1.0 },
      { id: "y", label: "Y", score: 50, weight: 0.5, contribution: -1.0 },
    ];
    render(<WaterfallChart contributions={zero} />);
    expect(screen.getByText(/0\.00/)).toBeInTheDocument();
  });

  it("renders empty contributions", () => {
    const { container } = render(<WaterfallChart contributions={[]} />);
    expect(container).toBeTruthy();
  });

  it("applies className", () => {
    const { container } = render(<WaterfallChart contributions={contributions} className="my-chart" />);
    expect(container.firstChild).toHaveClass("my-chart");
  });
});
