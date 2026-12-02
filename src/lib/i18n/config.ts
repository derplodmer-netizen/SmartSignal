import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";
import pt from "../../../messages/pt.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";

export const LOCALES = ["en", "tr", "pt", "es", "fr", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  ru: "Русский",
  en: "English",
  tr: "Türkçe",
  pt: "Português",
  es: "Español",
  fr: "Français",
};

export type Dictionary = typeof ru;
export const DICTIONARIES: Record<Locale, Dictionary> = { ru, en, tr, pt, es, fr } as Record<Locale, Dictionary>;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Pay SDK supports de,en,es,fr,hi,it,ru,tr,ua,ar,cs — no Portuguese, so pt falls back to English for the payment form only. */
export function paySdkLocale(locale: Locale): string {
  return locale === "pt" ? "en" : locale;
}

export function translate(dict: Dictionary, key: string, vars?: Record<string, string | number>): string {
  let value: unknown = dict;
  for (const part of key.split(".")) {
    value = value && typeof value === "object" ? (value as Record<string, unknown>)[part] : undefined;
  }
  if (typeof value !== "string") {
    // fall back to English, then the key itself
    if (dict !== DICTIONARIES.en) return translate(DICTIONARIES.en, key, vars);
    return key;
  }
  return vars ? value.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : value;
}

export function intlLocale(locale: Locale): string {
  return { ru: "ru-RU", en: "en-US", tr: "tr-TR", pt: "pt-BR", es: "es-ES", fr: "fr-FR" }[locale];
}
