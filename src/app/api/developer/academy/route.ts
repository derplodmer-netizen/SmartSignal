import { headers } from "next/headers";
import { z } from "zod";
import { ApiError, json, readJson, requireDeveloper, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { audit } from "@/lib/services/journal";
import { LESSON_KEYS, youtubeId } from "@/lib/academy";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireDeveloper();
  return json({ videos: await prisma.academyVideo.findMany({ orderBy: [{ lessonKey: "asc" }, { sortOrder: "asc" }] }) });
});

const createSchema = z.object({
  lessonKey: z.enum(LESSON_KEYS),
  title: z.string().trim().min(2).max(120),
  youtubeUrl: z.string().url().max(300),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const POST = route(async (req) => {
  const dev = await requireDeveloper();
  const body = createSchema.parse(await readJson(req));
  if (!youtubeId(body.youtubeUrl)) throw new ApiError(400, "BAD_YOUTUBE", "Only YouTube links are supported");
  const video = await prisma.academyVideo.create({ data: body });
  await audit({ action: "ACADEMY_ADD", developerId: dev.id, description: `Video "${body.title}" → ${body.lessonKey}`, ip: clientIp(await headers()) });
  return json({ video }, 201);
});

export const DELETE = route(async (req) => {
  const dev = await requireDeveloper();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new ApiError(400, "BAD_ID", "id required");
  await prisma.academyVideo.delete({ where: { id } });
  await audit({ action: "ACADEMY_DELETE", developerId: dev.id, description: `Video ${id} removed`, ip: clientIp(await headers()) });
  return json({ ok: true });
});
