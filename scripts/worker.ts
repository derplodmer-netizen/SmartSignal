/**
 * Smart Signal background worker (separate Railway service: `npm run worker`).
 *  - generates AUTO signals from Binodex quotes (EMA cross + RSI) when enabled in the Admin Panel
 *  - activates / completes signals on schedule and records AUTO signal results from real quotes
 *  - AUTO TRADING: opens trades for users who explicitly enabled it (idempotent per signal × user)
 *  - listens to the Binodex WebSocket (server-side) and settles trades as soon as they close
 *  - settles open trades from Binodex closed-trade history (fallback polling every 10 s)
 *  - refreshes Binodex tokens before they expire
 *  - cleans expired sessions
 * All state is in PostgreSQL; duplicate execution is impossible thanks to unique commandId + claim step,
 * so a restart or a second replica never opens a trade twice.
 */
import { prisma } from "../src/lib/db";
import { env } from "../src/lib/env";
import { getBinaryPairs } from "../src/lib/binodex/market";
import { getValidAccessToken } from "../src/lib/binodex/tokens";
import { advanceSignalStatuses, audienceUserIds } from "../src/lib/services/signals";
import { executeTrade, settleUserTrades } from "../src/lib/services/trading";
import { parseRisk } from "../src/lib/validation";
import { activity } from "../src/lib/services/journal";
import { BrokerSocketPool } from "../src/lib/binodex/realtime";
import { generateAutoSignals, settleAutoSignals } from "../src/lib/services/signal-generator";
import { depositReminderTick, missedResultsTick } from "../src/lib/services/engagement";

const TICK_MS = 3000;
const FRESH_SIGNAL_MS = 60_000; // auto trades only on signals that started less than 60 s ago
let stopping = false;
let lastSettle = 0;
let lastRefresh = 0;
let lastCleanup = 0;
let lastWsSync = 0;
let lastGenerate = 0;
let lastEngagement = 0;
let lastSignalSettle = 0;
const settleSoon = new Set<string>();
const WORKER_ID = `${process.env.RAILWAY_REPLICA_ID ?? process.env.HOSTNAME ?? "local"}:${process.pid}:${Date.now()}`;
const LEASE_MS = 30_000;
let leader = false;

/**
 * Single active worker: a lease row in PlatformSetting ("workerLease").
 * Doubles as a heartbeat the website shows in AUTO TRADING diagnostics.
 */
async function holdLease(): Promise<boolean> {
  const now = Date.now();
  const value = JSON.stringify({ owner: WORKER_ID, until: now + LEASE_MS, at: now, demoMode: env.demoMode });
  const rows = await prisma.$queryRaw<Array<{ key: string }>>`
    INSERT INTO "PlatformSetting" ("key", "value", "updatedAt") VALUES ('workerLease', ${value}::jsonb, NOW())
    ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
    WHERE ("PlatformSetting"."value"->>'until')::bigint < ${now}::bigint OR "PlatformSetting"."value"->>'owner' = ${WORKER_ID}
    RETURNING "key"`;
  return rows.length > 0;
}

// Binodex WebSocket: instant settlement when Binodex reports a closed trade.
const pool = new BrokerSocketPool({
  onTradeClosed: (userId) => settleSoon.add(userId),
  onAuthError: (userId, message) => log(`ws auth ${userId}: ${message}`),
  log,
});

async function wsSyncTick() {
  // Keep sockets only for users who have open trades or auto trading switched on.
  const [withOpen, withAuto] = await Promise.all([
    prisma.trade.findMany({ where: { status: "OPEN" }, distinct: ["userId"], select: { userId: true }, take: 200 }),
    prisma.userSettings.findMany({ where: { autoTradingEnabled: true }, select: { userId: true }, take: 200 }),
  ]);
  const ids = Array.from(new Set([...withOpen, ...withAuto].map((x) => x.userId)));
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, binodexAccount: { connectionStatus: "CONNECTED" } },
    select: { id: true, binodexUserId: true },
  });
  await pool.sync(users.map((u) => ({ userId: u.id, binodexUserId: u.binodexUserId })));
}

function log(...args: unknown[]) {
  console.log(new Date().toISOString(), "[worker]", ...args);
}

async function resolveAssetId(signal: { assetId: number | null; pair: string }): Promise<number | null> {
  if (signal.assetId) return signal.assetId;
  try {
    const pair = (await getBinaryPairs()).find((p) => p.symbol === signal.pair);
    return pair?.id ?? null;
  } catch {
    return null;
  }
}

async function autoTradeTick() {
  const now = Date.now();
  const signals = await prisma.signal.findMany({ where: { status: "ACTIVE", startAt: { gte: new Date(now - FRESH_SIGNAL_MS) } }, orderBy: { createdAt: "asc" } });
  const minuteStart = new Date(Math.floor(now / 60_000) * 60_000);
  for (const signal of signals) {
    const assetId = await resolveAssetId(signal);
    if (!assetId) {
      log(`signal ${signal.id}: unknown asset for ${signal.pair}, skipped`);
      continue;
    }
    const audience = new Set(await audienceUserIds(signal));
    const candidates = await prisma.userSettings.findMany({
      where: {
        autoTradingEnabled: true,
        autoTradingBlocked: false,
        tradingMode: "AUTO",
        userId: { in: Array.from(audience) },
        user: { accessStatus: "ACTIVE" },
      },
      select: { userId: true, riskSettings: true },
    });
    if (!candidates.length) continue;
    const done = new Set(
      (
        await prisma.tradingCommand.findMany({
          where: { commandId: { in: candidates.map((c) => `auto:${signal.id}:${c.userId}`) } },
          select: { commandId: true },
        })
      ).map((c) => c.commandId),
    );
    for (const c of candidates) {
      if (stopping) return;
      const commandId = `auto:${signal.id}:${c.userId}`;
      if (done.has(commandId)) continue;
      // Re-read the switch right before sending: "Stop" must take effect instantly.
      const fresh = await prisma.userSettings.findUnique({ where: { userId: c.userId }, select: { autoTradingEnabled: true } });
      if (!fresh?.autoTradingEnabled) continue;
      const risk = parseRisk(c.riskSettings);
      if (signal.source === "AUTO") {
        // Generated signals: only the user's own pairs, and at most one auto trade per minute.
        if (risk.pairs.length && !risk.pairs.includes(signal.pair)) continue;
        const thisMinute = await prisma.tradingCommand.count({
          where: { userId: c.userId, source: "AUTO", createdAt: { gte: minuteStart }, status: { in: ["PENDING", "EXECUTING", "SUCCEEDED"] } },
        });
        if (thisMinute > 0) continue;
      }
      // Generated signals follow the user's own expiry choice (closest of the selected ones).
      const expiry =
        signal.source === "AUTO" && risk.expiries.length && !risk.expiries.includes(signal.expiry)
          ? risk.expiries.reduce((b, e) => (Math.abs(e - signal.expiry) < Math.abs(b - signal.expiry) ? e : b), risk.expiries[0])
          : signal.expiry;
      const outcome = await executeTrade({
        commandId,
        userId: c.userId,
        source: "AUTO",
        signalId: signal.id,
        assetId,
        pair: signal.pair,
        direction: signal.direction,
        expiry,
        amount: risk.amount,
      });
      log(`auto ${commandId}: ${outcome.status}${"code" in outcome ? ` ${outcome.code}` : ""}`);
      if (outcome.status === "FAILED" && "code" in outcome && outcome.code === "REAUTH_REQUIRED") {
        await prisma.userSettings.update({ where: { userId: c.userId }, data: { autoTradingEnabled: false } });
        await activity(c.userId, "AUTO_STOP", "Auto trading stopped: Binodex session expired, sign in again");
      }
    }
  }
}

async function settleTick() {
  const users = await prisma.trade.findMany({
    where: { status: "OPEN", expiresAt: { lte: new Date(Date.now() - 2000) } },
    distinct: ["userId"],
    select: { userId: true },
    take: 200,
  });
  for (const { userId } of users) {
    try {
      const n = await settleUserTrades(userId);
      if (n) log(`settled ${n} trade(s) for ${userId}`);
    } catch (e) {
      log(`settle ${userId} failed:`, e instanceof Error ? e.message : e);
    }
  }
}

async function refreshTick() {
  const soon = new Date(Date.now() + 24 * 3600_000);
  const accounts = await prisma.binodexAccount.findMany({
    where: { connectionStatus: "CONNECTED", tokenExpiresAt: { lte: soon } },
    select: { userId: true },
    take: 100,
  });
  for (const a of accounts) {
    try {
      await getValidAccessToken(a.userId);
    } catch (e) {
      log(`token refresh ${a.userId} failed:`, e instanceof Error ? e.message : e);
    }
  }
}

async function cleanupTick() {
  const now = new Date();
  await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.developerSession.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 86_400_000) } } });
}

async function loop() {
  log(`started (demoMode=${env.demoMode})`);
  while (!stopping) {
    const started = Date.now();
    try {
      const isLeader = await holdLease();
      if (isLeader !== leader) log(isLeader ? "lease acquired — this worker is active" : "another worker is active — standing by");
      leader = isLeader;
      if (!leader) {
        await new Promise((r) => setTimeout(r, 10_000));
        continue;
      }
      // Built-in signal generator: publishes AUTO signals that the next step trades for AUTO users.
      if (Date.now() - lastGenerate > 5_000) {
        lastGenerate = Date.now();
        const rep = await generateAutoSignals().catch((e) => {
          log("generator:", e instanceof Error ? e.message : e);
          return null;
        });
        for (const p of rep?.published ?? []) log(`auto signal ${p.pair} ${p.direction}: ${p.reason}`);
      }
      await advanceSignalStatuses();
      await autoTradeTick();
      // Engagement pop-ups: "while you were away" results + deposit reminders.
      if (Date.now() - lastEngagement > 10 * 60_000) {
        lastEngagement = Date.now();
        const [m, d] = await Promise.all([missedResultsTick().catch(() => 0), depositReminderTick().catch(() => 0)]);
        if (m || d) log(`notifications: ${m} missed-results, ${d} deposit reminders`);
      }
      if (Date.now() - lastSignalSettle > 30_000) {
        lastSignalSettle = Date.now();
        const n = await settleAutoSignals().catch(() => 0);
        if (n) log(`auto signal results recorded: ${n}`);
      }
      if (settleSoon.size) {
        const ids = Array.from(settleSoon);
        settleSoon.clear();
        for (const id of ids) await settleUserTrades(id).catch((e) => log(`ws settle ${id}:`, e instanceof Error ? e.message : e));
      }
      if (!env.demoMode && Date.now() - lastWsSync > 30_000) {
        lastWsSync = Date.now();
        await wsSyncTick().catch((e) => log("ws sync:", e instanceof Error ? e.message : e));
      }
      if (Date.now() - lastSettle > 10_000) {
        lastSettle = Date.now();
        await settleTick();
      }
      if (Date.now() - lastRefresh > 10 * 60_000) {
        lastRefresh = Date.now();
        await refreshTick();
      }
      if (Date.now() - lastCleanup > 6 * 3600_000) {
        lastCleanup = Date.now();
        await cleanupTick();
      }
    } catch (e) {
      log("tick error:", e instanceof Error ? e.message : e);
    }
    await new Promise((r) => setTimeout(r, Math.max(250, TICK_MS - (Date.now() - started))));
  }
  pool.closeAll();
  await prisma.$disconnect();
  log("stopped");
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    log(`${sig} received, finishing current tick…`);
    stopping = true;
  });
}

loop().catch((e) => {
  console.error(e);
  process.exit(1);
});
