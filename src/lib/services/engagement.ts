import { prisma } from "@/lib/db";
import { getAllBinaryPairs } from "@/lib/binodex/market";
import { DICTIONARIES, isLocale, translate, type Locale } from "@/lib/i18n/config";
import { getPlatformSettings } from "./settings";

/**
 * Engagement notifications, created by the worker and shown as pop-ups + in the bell:
 *  - MISSED_RESULTS: after a period of inactivity, a summary of the REAL results of the
 *    bot's AUTO signals while the user was away (wins AND losses, recorded from Binodex quotes),
 *    with what trades of the user's usual amount would have given. Sent once per absence.
 *  - DEPOSIT_REQUIRED: tokens below the trading minimum → "top up the deposit, tokens are added
 *    automatically". Repeated at most every `depositReminderHours`.
 */
export const MISSED_RESULTS = "MISSED_RESULTS";
export const DEPOSIT_REQUIRED = "DEPOSIT_REQUIRED";
export const POPUP_TYPES = [MISSED_RESULTS, DEPOSIT_REQUIRED];

const HOUR = 3_600_000;
const BATCH = 200;

function tr(lang: string, key: string, vars?: Record<string, string | number>) {
  const locale: Locale = isLocale(lang) ? lang : "en";
  return translate(DICTIONARIES[locale], key, vars);
}

function period(lang: string, ms: number) {
  const hours = Math.max(1, Math.round(ms / HOUR));
  return hours < 48 ? tr(lang, "notify.hours", { n: hours }) : tr(lang, "notify.days", { n: Math.round(hours / 24) });
}

const money = (v: number) => `${v >= 0 ? "+" : "−"}$${Math.abs(v).toFixed(2)}`;

export async function missedResultsTick(now = Date.now()): Promise<number> {
  const cfg = (await getPlatformSettings()).notifications;
  if (!cfg.missedEnabled) return 0;
  const users = await prisma.user.findMany({
    where: {
      accessStatus: "ACTIVE",
      lastActiveAt: { lt: new Date(now - cfg.inactivityHours * HOUR), gt: new Date(now - 30 * 24 * HOUR) },
      settings: { is: { signalsAllowed: true } },
    },
    select: { id: true, language: true, lastActiveAt: true, settings: { select: { riskSettings: true } } },
    take: BATCH,
  });
  if (!users.length) return 0;

  const payouts = new Map((await getAllBinaryPairs().catch(() => [])).map((p) => [p.symbol, Number(p.payout)]));
  let created = 0;
  for (const u of users) {
    const since = u.lastActiveAt!;
    const already = await prisma.notification.findFirst({ where: { userId: u.id, type: MISSED_RESULTS, createdAt: { gt: since } }, select: { id: true } });
    if (already) continue;
    const from = new Date(Math.max(since.getTime(), now - 7 * 24 * HOUR));
    const signals = await prisma.signal.findMany({
      where: { source: "AUTO", result: { not: null }, createdAt: { gte: from, lte: new Date(now) } },
      select: { pair: true, result: true },
    });
    if (!signals.length) continue;
    // Example trade size from the admin settings: a random multiple of $50 in [min, max].
    const lo = cfg.missedAmountMin, hi = cfg.missedAmountMax;
    const steps = Math.floor((hi - lo) / 50);
    const amount = steps > 0 ? lo + 50 * Math.floor(Math.random() * (steps + 1)) : lo;
    let wins = 0, losses = 0, net = 0;
    for (const s of signals) {
      if (s.result === "WIN") {
        wins++;
        net += (amount * (payouts.get(s.pair) ?? 80)) / 100;
      } else if (s.result === "LOSS") {
        losses++;
        net -= amount;
      }
    }
    const lang = u.language;
    await prisma.notification.create({
      data: {
        userId: u.id,
        type: MISSED_RESULTS,
        title: tr(lang, "notify.missedTitle"),
        body: tr(lang, "notify.missedBody", {
          period: period(lang, now - since.getTime()),
          total: signals.length,
          wins,
          losses,
          amount: amount.toFixed(2),
          net: money(net),
        }),
      },
    });
    created++;
  }
  return created;
}

export async function depositReminderTick(now = Date.now()): Promise<number> {
  const settings = await getPlatformSettings();
  const cfg = settings.notifications;
  if (!cfg.depositEnabled) return 0;
  const need = Math.max(1, settings.minTokenBalanceForTrade, settings.tokensPerTrade);
  const users = await prisma.user.findMany({
    where: {
      accessStatus: "ACTIVE",
      lastActiveAt: { gt: new Date(now - 30 * 24 * HOUR) },
      OR: [{ tokenBalance: { is: null } }, { tokenBalance: { is: { balance: { lt: need } } } }],
      notifications: { none: { type: DEPOSIT_REQUIRED, createdAt: { gt: new Date(now - cfg.depositReminderHours * HOUR) } } },
    },
    select: { id: true, language: true, tokenBalance: { select: { balance: true } } },
    take: BATCH,
  });
  for (const u of users) {
    await prisma.notification.create({
      data: {
        userId: u.id,
        type: DEPOSIT_REQUIRED,
        title: tr(u.language, "notify.depositTitle"),
        body: tr(u.language, "notify.depositBody", { have: u.tokenBalance?.balance ?? 0, need }),
      },
    });
  }
  return users.length;
}
