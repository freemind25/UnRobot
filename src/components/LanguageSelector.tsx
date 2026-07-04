/**
 * Language Selector Component — Dropdown for FR/EN locale switching.
 *
 * Uses the i18n context and stores preference in localStorage.
 */

import React, { useState, useRef, useEffect } from "react";
import { Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Locale } from "@/lib/knowledge/lke-types";

const LanguageSelector: React.FC = () => {
  const { locale, setLocale, availableLocales } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClick);
      return () => document.removeEventListener('mousedown', handleClick);
    }
  }, [open]);

  const flagEmoji: Record<Locale, string> = { fr: '🇫🇷', en: '🇬🇧' };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-colors"
        title="Langue"
      >
        <Globe className="w-3.5 h-3.5" />
        <span>{flagEmoji[locale]}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-36 rounded-lg border border-border bg-card shadow-lg z-50 py-1 overflow-hidden">
          {availableLocales.map(loc => (
            <button
              key={loc.code}
              onClick={() => { setLocale(loc.code); setOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors ${
                locale === loc.code
                  ? 'bg-signal/10 text-signal'
                  : 'text-foreground hover:bg-white/[0.04]'
              }`}
            >
              <span>{flagEmoji[loc.code]}</span>
              <span>{loc.nativeName}</span>
              {locale === loc.code && <span className="ml-auto text-[9px]">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;