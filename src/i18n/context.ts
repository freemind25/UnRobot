import { createContext } from "react";
import { fr } from "./fr";

/* ── Types ──────────────────────────────────────────────────── */

export type Lang = "fr" | "en";

/**
 * `fr` est déclaré `as const` (types littéraux) : dériver `Translations` de
 * `typeof fr` directement figerait les valeurs FR en types littéraux et rendrait
 * toute traduction EN différente invalide (603 erreurs TS2322).
 * `DeepString` préserve la STRUCTURE (parité des clés FR/EN vérifiée par le
 * compilateur) tout en relâchant les feuilles littéraires vers `string`.
 */
type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : DeepString<T[K]> };
export type Translations = DeepString<typeof fr>;

export interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

/* ── Context ────────────────────────────────────────────────── */

export const I18nContext = createContext<I18nContextValue | null>(null);
