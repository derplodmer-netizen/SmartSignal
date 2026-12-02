import { prisma } from "@/lib/db";

/** In-memory sliding window limiter (per instance) for cheap public endpoints. */
const buckets = new Map<string, number[]>();

export function memoryRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 50_000) buckets.clear();
  return true;
}

/**
 * Database-backed limiter for sensitive actions (developer login). Works across instances.
 * Returns true when another attempt is allowed.
 */
export async function dbAttemptAllowed(key: string, maxFailures: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  const failures = await prisma.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } });
  return failures < maxFailures;
}

export async function recordAttempt(key: string, success: boolean) {
  await prisma.loginAttempt.create({ data: { key, success } });
}
