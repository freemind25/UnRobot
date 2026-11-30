import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { useStableSnapshot } from "../useStableSnapshot";

type Snapshot = { value: number; double: number };

describe("useStableSnapshot — référence du snapshot", () => {
  it("renvoie la même référence sans changement de champ et une nouvelle dès qu'un champ évolue", async () => {
    const seen: Snapshot[] = [];
    const user = userEvent.setup();

    function Probe() {
      const [renders, setRenders] = useState(0);
      const [value, setValue] = useState(1);
      const snapshot = useStableSnapshot(() => ({
        value,
        double: value * 2,
      }));
      seen.push(snapshot);
      return (
        <>
          <button onClick={() => setRenders((n) => n + 1)}>rendu {renders}</button>
          <button onClick={() => setValue((v) => v + 1)}>valeur {value}</button>
        </>
      );
    }

    render(<Probe />);
    const first: Snapshot = seen[seen.length - 1];

    // Un rendu dont aucun champ ne change conserve la référence précédente.
    await user.click(screen.getByRole("button", { name: /rendu/i }));
    expect(seen[seen.length - 1]).toBe(first);

    // Un champ modifié produit un nouvel objet, à jour.
    await user.click(screen.getByRole("button", { name: /valeur/i }));
    const changed: Snapshot = seen[seen.length - 1];
    expect(changed).not.toBe(first);
    expect(changed).toEqual({ value: 2, double: 4 });
  });

  it("renvoie un nouvel objet quand une clé apparaît ou disparaît, même à valeurs égales", async () => {
    const seen: Record<string, unknown>[] = [];
    const user = userEvent.setup();

    function Probe() {
      const [withExtra, setWithExtra] = useState(false);
      const snapshot = useStableSnapshot(() => ({
        value: 1,
        ...(withExtra ? { extra: true } : {}),
      }));
      seen.push(snapshot);
      return (
        <button onClick={() => setWithExtra((w) => !w)}>
          clé {withExtra ? "présente" : "absente"}
        </button>
      );
    }

    render(<Probe />);
    const withoutKey = seen[seen.length - 1];
    expect(Object.keys(withoutKey)).toEqual(["value"]);

    // Une clé qui apparaît change la forme de l'objet : nouvelle référence.
    await user.click(screen.getByRole("button", { name: /clé absente/i }));
    const withKey = seen[seen.length - 1];
    expect(withKey).not.toBe(withoutKey);
    expect(withKey).toEqual({ value: 1, extra: true });

    // Une clé qui disparaît aussi, alors que `value` n'a pas bougé.
    await user.click(screen.getByRole("button", { name: /clé présente/i }));
    const back = seen[seen.length - 1];
    expect(back).not.toBe(withKey);
    expect(back).toEqual({ value: 1 });
  });
});
