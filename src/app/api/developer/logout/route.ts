import { json, route } from "@/lib/api";
import { destroyDeveloperSession, getDeveloperSession } from "@/lib/session";
import { audit } from "@/lib/services/journal";

export const POST = route(async () => {
  const session = await getDeveloperSession();
  if (session) await audit({ action: "DEV_LOGOUT", developerId: session.id, description: "Developer signed out" });
  await destroyDeveloperSession();
  return json({ ok: true });
});
