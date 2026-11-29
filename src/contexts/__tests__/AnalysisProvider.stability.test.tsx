import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { AnalysisProvider } from "../AnalysisProvider";
import { useAnalysis } from "../useAnalysis";

describe("AnalysisProvider — stabilité de la valeur du contexte", () => {
  it("conserve la même référence entre deux rendus sans changement d'état", async () => {
    const refs: unknown[] = [];
    const user = userEvent.setup();

    function Consumer() {
      const v = useAnalysis();
      refs.push(v);
      return null;
    }

    function Wrapper() {
      const [n, setN] = useState(0);
      return (
        <AnalysisProvider>
          <Consumer />
          <button onClick={() => setN((x) => x + 1)}>bump {n}</button>
        </AnalysisProvider>
      );
    }

    render(<Wrapper />);
    const first = refs[refs.length - 1];

    await user.click(screen.getByRole("button", { name: /bump/i }));

    const second = refs[refs.length - 1];
    expect(second).toBe(first);
  });
});