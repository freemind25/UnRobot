/**
 * React context and hook for i18n.
 *
 * Usage:
 *   // In App.tsx, wrap with <I18nProvider>
 *   import { I18nProvider } from '@/lib/i18n';
 *
 *   // In any component:
 *   const { t, locale, setLocale } = useI18n();
 *   t('kp.title')  // "Knowledge Packs"
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { Locale, UseTranslationReturn } from '@/lib/knowledge/lke-types';
import { translate, getSavedLocale, saveLocale, getAvailableLocales } from './index';

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  availableLocales: { code: Locale; name: string; nativeName: string }[];
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getSavedLocale);

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    saveLocale(newLocale);
  }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    return translate(locale, key, vars);
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => ({
    locale,
    setLocale,
    t,
    availableLocales: getAvailableLocales(),
  }), [locale, setLocale, t]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

/**
 * Hook for translations. Must be used within I18nProvider.
 */
export function useI18n(): UseTranslationReturn {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}