import { prisma } from "@/lib/db";

/** Audit log for every developer action. */
export async function audit(entry: {
  action: string;
  developerId?: string | null;
  targetUserId?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  await prisma.adminAuditLog.create({
    data: {
      action: entry.action,
      developerId: entry.developerId ?? null,
      targetUserId: entry.targetUserId ?? null,
      description: entry.description.slice(0, 1000),
      metadata: (entry.metadata ?? undefined) as never,
      ip: entry.ip ?? null,
    },
  });
}

/** Per-user journal (auto trading actions, checks, errors). */
export async function activity(userId: string, type: string, message: string, metadata?: Record<string, unknown>) {
  await prisma.activityLog
    .create({ data: { userId, type, message: message.slice(0, 1000), metadata: (metadata ?? undefined) as never } })
    .catch((e) => console.error("[activity]", e));
}
