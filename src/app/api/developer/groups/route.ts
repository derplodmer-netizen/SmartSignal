import { headers } from "next/headers";
import { z } from "zod";
import { json, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { audit } from "@/lib/services/journal";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireDeveloper();
  const groups = await prisma.userGroup.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { members: true } } } });
  return json({ groups });
});

const schema = z.object({ name: z.string().trim().min(2).max(60), userIds: z.array(z.string().min(1)).max(5000) });

/** Create a group or replace its members (by name). */
export const POST = route(async (req) => {
  const dev = await requireDeveloper();
  const body = schema.parse(await readJson(req));
  const group = await prisma.$transaction(async (tx) => {
    const g = await tx.userGroup.upsert({ where: { name: body.name }, create: { name: body.name }, update: {} });
    await tx.userGroupMember.deleteMany({ where: { groupId: g.id } });
    if (body.userIds.length) {
      await tx.userGroupMember.createMany({ data: body.userIds.map((userId) => ({ groupId: g.id, userId })), skipDuplicates: true });
    }
    return g;
  });
  await audit({ action: "GROUP_SAVE", developerId: dev.id, description: `Group "${body.name}" (${body.userIds.length} users)`, ip: clientIp(await headers()) });
  return json({ group });
});
