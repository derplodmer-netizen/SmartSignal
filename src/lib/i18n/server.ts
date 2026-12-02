import { cookies } from "next/headers";
import { cache } from "react";
import { getCurrentUser, LANG_COOKIE } from "@/lib/session";
import { DICTIONARIES, isLocale, translate, type Locale } from "./config";

/** Locale priority: signed-in user profile → cookie (guests) → DEFAULT_LANGUAGE (English by default). */
export const getLocale = cache(async (): Promise<Locale> => {
  const user = await getCurrentUser().catch(() => null);
  if (user && isLocale(user.language)) return user.language;
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  const def = process.env.DEFAULT_LANGUAGE;
  return isLocale(def) ? def : "en";
});

export async function getT() {
  const locale = await getLocale();
  const dict = DICTIONARIES[locale];
  return { locale, dict, t: (key: string, vars?: Record<string, string | number>) => translate(dict, key, vars) };
}
