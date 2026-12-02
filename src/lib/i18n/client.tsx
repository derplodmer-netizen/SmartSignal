"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { DICTIONARIES, intlLocale, translate, type Locale } from "./config";

interface I18nValue {
  locale: Locale;
  t: (key: string, vars?: Record<string, string | number>) => string;
  fmtDate: (value: string | number | Date) => string;
  fmtNumber: (value: number, digits?: number) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const dict = DICTIONARIES[locale];
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(dict, key, vars), [dict]);
  const value = useMemo<I18nValue>(() => {
    const tag = intlLocale(locale);
    return {
      locale,
      t,
      fmtDate: (v) => new Intl.DateTimeFormat(tag, { dateStyle: "short", timeStyle: "medium" }).format(new Date(v)),
      fmtNumber: (v, digits = 2) => new Intl.NumberFormat(tag, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v),
    };
  }, [locale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
