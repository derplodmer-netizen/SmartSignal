import type { Prisma, SignalStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

/** Signal lifecycle: DRAFT → (publish) → PENDING (startAt in future) | ACTIVE → COMPLETED; CANCELLED anytime before completion. */

export function statusOnPublish(startAt: Date | null, now = new Date()): SignalStatus {
  return startAt && startAt.getTime() > now.getTime() ? "PENDING" : "ACTIVE";
}

export async function publishSignal(id: string) {
  const signal = await prisma.signal.findUniqueOrThrow({ where: { id } });
  if (signal.status !== "DRAFT") throw new Error("Only drafts can be published");
  const now = new Date();
  const status = statusOnPublish(signal.startAt, now);
  return prisma.signal.update({
    where: { id },
    data: { status, publishedAt: now, startAt: signal.startAt ?? now },
  });
}

export async function cancelSignal(id: string) {
  const res = await prisma.signal.updateMany({
    where: { id, status: { in: ["DRAFT", "PENDING", "ACTIVE"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  if (!res.count) throw new Error("Signal cannot be cancelled");
}

/** Worker tick: PENDING → ACTIVE at startAt; ACTIVE → COMPLETED after startAt + expiry. */
export async function advanceSignalStatuses(now = new Date()) {
  const activated = await prisma.signal.findMany({ where: { status: "PENDING", startAt: { lte: now } } });
  for (const s of activated) {
    await prisma.signal.updateMany({ where: { id: s.id, status: "PENDING" }, data: { status: "ACTIVE" } });
  }
  const active = await prisma.signal.findMany({ where: { status: "ACTIVE" } });
  for (const s of active) {
    const start = (s.startAt ?? s.publishedAt ?? s.createdAt).getTime();
    if (start + s.expiry * 1000 <= now.getTime()) {
      await prisma.signal.updateMany({ where: { id: s.id, status: "ACTIVE" }, data: { status: "COMPLETED", closedAt: now } });
    }
  }
  return activated.map((s) => s.id);
}

/** Visibility filter for a user (audience rules). Drafts are never visible to users. */
export function signalWhereForUser(user: { id: string; accessStatus: string }): Prisma.SignalWhereInput {
  const audience: Prisma.SignalWhereInput[] = [
    { audience: "ALL" },
    { audience: "GROUP", group: { members: { some: { userId: user.id } } } },
  ];
  if (user.accessStatus === "ACTIVE") audience.push({ audience: "ACTIVE_ONLY" });
  return { status: { not: "DRAFT" }, OR: audience };
}

/** Users who should receive a signal (used by AUTO trading). */
export async function audienceUserIds(signal: { audience: string; groupId: string | null }): Promise<string[]> {
  if (signal.audience === "GROUP" && signal.groupId) {
    const members = await prisma.userGroupMember.findMany({ where: { groupId: signal.groupId }, select: { userId: true } });
    return members.map((m) => m.userId);
  }
  const users = await prisma.user.findMany({
    where: signal.audience === "ALL" ? {} : { accessStatus: "ACTIVE" },
    select: { id: true },
  });
  return users.map((u) => u.id);
}
