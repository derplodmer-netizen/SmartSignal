import { headers } from "next/headers";
import { z } from "zod";
import { json, readJson, requireDeveloper, route } from "@/lib/api";
import { env } from "@/lib/env";
import { clientIp } from "@/lib/request";
import { clampDemoFeed, getPlatformSettings, savePlatformSetting } from "@/lib/services/settings";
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
  demoFeed: z
    .object({
      enabled: z.boolean(),
      intervalSec: z.number().int().min(3).max(120),
      winRate: z.number().min(0.35).max(0.6),
      payoutPct: z.number().int().min(50).max(92),
      pairs: z.array(z.string().min(2).max(32)).max(40),
    })
    .optional(),
});

export const PUT = route(async (req) => {
  const dev = await requireDeveloper();
  const body = schema.parse(await readJson(req));
  const changed: string[] = [];
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    await savePlatformSetting(key as never, key === "demoFeed" ? clampDemoFeed(value as never) : value);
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
