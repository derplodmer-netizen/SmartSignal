import { json, route } from "@/lib/api";
import { destroyUserSession } from "@/lib/session";

export const POST = route(async () => {
  await destroyUserSession();
  return json({ ok: true });
});
