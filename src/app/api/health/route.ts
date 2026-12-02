import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Railway health check: app is up and PostgreSQL answers. Reveals no configuration values. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "ok", time: new Date().toISOString() });
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
