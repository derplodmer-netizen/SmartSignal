import type { Prisma } from "@prisma/client";
import { json, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** All users with search by Binodex ID / email / nickname. */
export const GET = route(async (req) => {
  await requireDeveloper();
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(0, Number(sp.get("page") ?? 0) || 0);
  const status = sp.get("status");
  const where: Prisma.UserWhereInput = {
    ...(q
      ? {
          OR: [
            { binodexUserId: { equals: q } },
            { email: { contains: q, mode: "insensitive" } },
            { username: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(status === "BLOGGER" ? { role: "BLOGGER" as const } : status ? { accessStatus: status as never } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      skip: page * 50,
      include: {
        tokenBalance: true,
        settings: { select: { autoTradingEnabled: true, autoTradingBlocked: true, tradingMode: true, allowManagedTrading: true, accountType: true } },
        binodexAccount: { select: { connectionStatus: true, tradingPermission: true } },
        _count: { select: { trades: true } },
      },
    }),
  ]);
  return json({
    total,
    page,
    users: users.map((u) => ({
      id: u.id,
      binodexUserId: u.binodexUserId,
      email: u.email,
      username: u.username,
      role: u.role,
      createdAt: u.createdAt,
      lastActiveAt: u.lastActiveAt,
      accessStatus: u.accessStatus,
      tokenBalance: u.tokenBalance?.balance ?? 0,
      trades: u._count.trades,
      autoTradingEnabled: u.settings?.autoTradingEnabled ?? false,
      autoTradingBlocked: u.settings?.autoTradingBlocked ?? false,
      allowManagedTrading: u.settings?.allowManagedTrading ?? false,
      tradingMode: u.settings?.tradingMode ?? "SIGNAL",
      accountType: u.settings?.accountType ?? "DEMO",
      connection: u.binodexAccount?.connectionStatus ?? null,
      tradingPermission: u.binodexAccount?.tradingPermission ?? "UNKNOWN",
    })),
  });
});
