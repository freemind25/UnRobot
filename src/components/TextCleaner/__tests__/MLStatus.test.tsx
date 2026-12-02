import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "@/i18n";
import React from "react";
import { MLStatus } from "../MLStatus";

function wrap(ui: React.ReactElement) {
  return render(<I18nProvider>{ui}</I18nProvider>);
}

const modelInfo = { name: "model-v1" } as any;

describe("MLStatus", () => {
  it("renders idle state", () => {
    wrap(<MLStatus state="idle" info={null} isInitializing={false} />);
    expect(screen.getByLabelText(/Modèle ML/)).toBeInTheDocument();
    expect(screen.getByText("ML non initialisé")).toBeInTheDocument();
  });

  it("renders loading state", () => {
    wrap(<MLStatus state="loading" info={null} isInitializing={false} />);
    expect(screen.getByText("Chargement...")).toBeInTheDocument();
  });

  it("renders ready state with info", () => {
    wrap(<MLStatus state="ready" info={modelInfo} isInitializing={false} />);
    expect(screen.getByText("Neural built-in")).toBeInTheDocument();
    expect(screen.getByText(/model-v1/)).toBeInTheDocument();
  });

  it("renders onnx-ready state", () => {
    wrap(<MLStatus state="onnx-ready" info={modelInfo} isInitializing={false} />);
    expect(screen.getByText("ONNX actif")).toBeInTheDocument();
  });

  it("renders error state", () => {
    wrap(<MLStatus state="error" info={null} isInitializing={false} />);
    expect(screen.getByText("Erreur")).toBeInTheDocument();
  });

  it("overrides label when isInitializing", () => {
    wrap(<MLStatus state="idle" info={null} isInitializing={true} />);
    expect(screen.getByText("Chargement...")).toBeInTheDocument();
  });

  it("renders customModelName", () => {
    wrap(<MLStatus state="ready" info={null} isInitializing={false} customModelName="custom-x" />);
    expect(screen.getByText(/\+ custom-x/)).toBeInTheDocument();
  });

  it("renders inferenceTimeMs", () => {
    wrap(<MLStatus state="ready" info={null} isInitializing={false} inferenceTimeMs={42} />);
    expect(screen.getByText(/\(42 ms\)/)).toBeInTheDocument();
  });

  it("does not render info when state not ready", () => {
    wrap(<MLStatus state="idle" info={modelInfo} isInitializing={false} />);
    expect(screen.queryByText(/model-v1/)).toBeNull();
  });
});
