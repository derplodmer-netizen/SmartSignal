import { headers } from "next/headers";
import { z } from "zod";
import { json, readJson, requireDeveloper, route } from "@/lib/api";
import { env } from "@/lib/env";
import { clientIp } from "@/lib/request";
import { clampAutoSignals, clampDemoFeed, clampNotifications, getPlatformSettings, savePlatformSetting } from "@/lib/services/settings";
import { audit } from "@/lib/services/journal";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireDeveloper();
  const settings = await getPlatformSettings(true);
  return json({
    settings,
    integration: {
      brokerConfigured: env.broker.configured,
      partnerApiConfigured: Boolean(env.partner.apiKey),
      refCodeConfigured: Boolean(env.broker.refCode),
      demoMode: env.demoMode,
      wsUrl: env.broker.wsUrl,
      apiUrl: env.broker.apiUrl,
    },
  });
});

const schema = z.object({
  tokensPerUsd: z.number().positive().max(1_000_000).nullable().optional(),
  minDepositUsd: z.number().min(0).max(1_000_000).nullable().optional(),
  minTokenBalanceForTrade: z.number().int().min(0).max(1_000_000).optional(),
  tokensPerTrade: z.number().int().min(0).max(1_000_000).optional(),
  tradingAccessActivated: z.boolean().optional(),
  demoRequiresDeposit: z.boolean().optional(),
  notifications: z
    .object({
      missedEnabled: z.boolean(),
      inactivityHours: z.number().int().min(1).max(720),
      missedAmountMin: z.number().int().min(1).max(100_000),
      missedAmountMax: z.number().int().min(1).max(100_000),
      depositEnabled: z.boolean(),
      depositReminderHours: z.number().int().min(6).max(720),
    })
    .optional(),
  demoFeed: z
    .object({
      enabled: z.boolean(),
      intervalSec: z.number().int().min(3).max(120),
      winRate: z.number().min(0.35).max(0.8),
      payoutPct: z.number().int().min(50).max(92),
      pairs: z.array(z.string().min(2).max(32)).max(40),
    })
    .optional(),
  autoSignals: z
    .object({
      enabled: z.boolean(),
      mode: z.enum(["EVERY_MINUTE", "CROSS"]).default("EVERY_MINUTE"),
      minStrength: z.number().int().min(50).max(95).default(50),
      pairs: z.array(z.string().min(2).max(32)).max(30),
      maxPairs: z.number().int().min(1).max(30),
      expirySec: z.number().int().min(60).max(900),
      cooldownMin: z.number().int().min(1).max(240),
      maxPerHour: z.number().int().min(1).max(60),
      audience: z.enum(["ALL", "ACTIVE_ONLY"]),
    })
    .optional(),
});

export const PUT = route(async (req) => {
  const dev = await requireDeveloper();
  const body = schema.parse(await readJson(req));
  const changed: string[] = [];
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    const v = key === "demoFeed" ? clampDemoFeed(value as never) : key === "autoSignals" ? clampAutoSignals(value as never) : key === "notifications" ? clampNotifications(value as never) : value;
    await savePlatformSetting(key as never, v);
    changed.push(key);
  }
  await audit({
    action: "SETTINGS_UPDATE",
    developerId: dev.id,
    description: `Platform settings changed: ${changed.join(", ")}`,
    metadata: body as Record<string, unknown>,
    ip: clientIp(await headers()),
  });
  return json({ ok: true, settings: await getPlatformSettings(true) });
});
