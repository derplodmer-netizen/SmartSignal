import { headers } from "next/headers";
import { ApiError, json, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { signalSchema } from "@/lib/validation";
import { audit } from "@/lib/services/journal";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await requireDeveloper();
  const status = new URL(req.url).searchParams.get("status");
  const signals = await prisma.signal.findMany({
    where: status ? { status: status as never } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { group: { select: { name: true } }, _count: { select: { trades: true } } },
  });
  return json({ signals });
});

/** Create a DRAFT signal. */
export const POST = route(async (req) => {
  const dev = await requireDeveloper();
  const body = signalSchema.parse(await readJson(req));
  if (body.audience === "GROUP" && !body.groupId) throw new ApiError(400, "GROUP_REQUIRED", "Select a user group");
  const signal = await prisma.signal.create({
    data: {
      assetId: body.assetId ?? null,
      pair: body.pair,
      direction: body.direction,
      expiry: body.expiry,
      comment: body.comment || null,
      startAt: body.startAt ? new Date(body.startAt) : null,
      audience: body.audience,
      groupId: body.audience === "GROUP" ? body.groupId! : null,
    },
  });
  await audit({
    action: "SIGNAL_CREATE",
    developerId: dev.id,
    description: `Draft ${signal.pair} ${signal.direction} ${signal.expiry}s`,
    metadata: { signalId: signal.id },
    ip: clientIp(await headers()),
  });
  return json({ signal }, 201);
});
