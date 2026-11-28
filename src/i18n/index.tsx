import React, { useState, useCallback, useMemo, useEffect } from "react";
import { fr } from "./fr";
import { en } from "./en";
import { I18nContext, type I18nContextValue, type Lang, type Translations } from "./context";

export type { Lang, Translations, I18nContextValue } from "./context";
export { I18nContext } from "./context";

/* ── Translations map ───────────────────────────────────────── */

const translations: Record<Lang, Translations> = { fr, en };

const STORAGE_KEY = "unrobot-lang";

function loadSavedLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {
    // localStorage unavailable (SSR, etc.)
  }
  return "fr";
}

/* ── resolve helper ─────────────────────────────────────────── */

function resolve(obj: unknown, path: string): string {
  const keys = path.split(".");
  let current: unknown = obj;
  for (const k of keys) {
    if (current == null || typeof current !== "object") return path;
    current = (current as Record<string, unknown>)[k];
  }
  return typeof current === "string" ? current : path;
}

/* ── Provider ──────────────────────────────────────────────── */

interface I18nProviderProps {
  children: React.ReactNode;
  defaultLang?: Lang;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  children,
  defaultLang = "fr",
}) => {
  const [lang, setLangState] = useState<Lang>(loadSavedLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  // Sync default if no saved preference
  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setLangState(defaultLang);
      }
    } catch {
      // ignore
    }
  }, [defaultLang]);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      let result = resolve(translations[lang], key);
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          result = result.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        }
      }
      return result;
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
