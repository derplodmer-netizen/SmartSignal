import { z } from "zod";
import { json, readJson, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { POPUP_TYPES } from "@/lib/services/engagement";

export const dynamic = "force-dynamic";

/** ?popup=1 → unread engagement messages shown as pop-ups (latest first). */
export const GET = route(async (req) => {
  const user = await requireUser();
  if (new URL(req.url).searchParams.get("popup")) {
    const items = await prisma.notification.findMany({
      where: { userId: user.id, readAt: null, type: { in: POPUP_TYPES } },
      orderBy: { createdAt: "desc" },
      take: 3,
    });
    return json({ items });
  }
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 });
  return json({ items, unread: items.filter((n) => !n.readAt).length });
});

const body = z.object({ id: z.string().min(1).max(64).optional() }).optional();

/** Mark one ({ id }) or all notifications as read. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const parsed = body.parse(await readJson(req).catch(() => undefined));
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null, ...(parsed?.id ? { id: parsed.id } : {}) },
    data: { readAt: new Date() },
  });
  return json({ ok: true });
});
