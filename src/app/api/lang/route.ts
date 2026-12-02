import { cookies } from "next/headers";
import { z } from "zod";
import { json, readJson, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getCurrentUser, LANG_COOKIE } from "@/lib/session";
import { localeSchema } from "@/lib/validation";

/** Saves the language in a cookie (guests) and in the user profile (signed-in users). */
export const POST = route(async (req) => {
  const { locale } = z.object({ locale: localeSchema }).parse(await readJson(req));
  (await cookies()).set(LANG_COOKIE, locale, { httpOnly: false, sameSite: "lax", secure: env.isProd, path: "/", maxAge: 365 * 86400 });
  const user = await getCurrentUser();
  if (user) {
    await prisma.user.update({ where: { id: user.id }, data: { language: locale } });
    await prisma.userSettings.updateMany({ where: { userId: user.id }, data: { language: locale } });
  }
  return json({ ok: true, locale });
});
