import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Is the database reached over Railway's private network (fast) or a public proxy (slow)? */
function dbNetwork(): "private" | "public" | "unknown" {
  try {
    const host = new URL(process.env.DATABASE_URL ?? "").hostname;
    if (host.endsWith(".railway.internal") || host === "localhost" || host === "127.0.0.1") return "private";
    return host ? "public" : "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Railway health check: app is up, PostgreSQL answers and the schema (migrations) is in place.
 * Also reports timings for diagnosing slowness. Reveals no configuration values.
 */
export async function GET() {
  const t0 = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
  const t1 = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbPingMs = Math.round(performance.now() - t1);
  try {
    await Promise.all([
      prisma.platformSetting.count(),
      prisma.loginAttempt.count({ where: { key: "__health__" } }),
      prisma.user.count({ where: { role: "BLOGGER" } }),
    ]);
  } catch {
    return Response.json({ status: "error", db: "ok", schema: "missing — run: npx prisma migrate deploy" }, { status: 503 });
  }
  return Response.json({
    status: "ok",
    db: "ok",
    schema: "ok",
    dbPingMs,
    totalMs: Math.round(performance.now() - t0),
    dbNetwork: dbNetwork(),
    region: process.env.RAILWAY_REPLICA_REGION ?? null,
    memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    uptimeMin: Math.round(process.uptime() / 60),
    time: new Date().toISOString(),
  });
}
