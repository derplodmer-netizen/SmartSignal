import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Railway health check: app is up, PostgreSQL answers and the schema (migrations) is in place.
 * Reveals no configuration values.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
  try {
    await prisma.platformSetting.count();
    await prisma.loginAttempt.count({ where: { key: "__health__" } });
    await prisma.user.count({ where: { role: "BLOGGER" } });
  } catch {
    return Response.json({ status: "error", db: "ok", schema: "missing — run: npx prisma migrate deploy" }, { status: 503 });
  }
  return Response.json({ status: "ok", db: "ok", schema: "ok", time: new Date().toISOString() });
}
