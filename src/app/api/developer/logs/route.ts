import { json, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** ?kind=audit|commands|tokens|logins */
export const GET = route(async (req) => {
  await requireDeveloper();
  const kind = new URL(req.url).searchParams.get("kind") ?? "audit";
  if (kind === "commands") {
    const items = await prisma.tradingCommand.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { binodexUserId: true, username: true } } },
    });
    return json({ kind, items });
  }
  if (kind === "tokens") {
    const items = await prisma.tokenTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { binodexUserId: true, username: true } } },
    });
    return json({ kind, items });
  }
  const where = kind === "logins" ? { action: { startsWith: "DEV_LOGIN" } } : {};
  const items = await prisma.adminAuditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { targetUser: { select: { binodexUserId: true, username: true } } },
  });
  return json({ kind, items });
});
