import { z } from "zod";

export const LOCALES = ["ru", "en", "tr", "pt", "es", "fr"] as const;
export const localeSchema = z.enum(LOCALES);

export const riskSettingsSchema = z.object({
  pairs: z.array(z.string().min(1).max(32)).max(50).default([]),
  expiries: z.array(z.number().int().min(15).max(3600)).max(20).default([]),
  amount: z.number().positive().max(100_000).default(1),
  maxTradesPerDay: z.number().int().min(1).max(500).default(10),
  dailyLossLimit: z.number().positive().max(1_000_000).default(10),
  maxRiskAmount: z.number().positive().max(1_000_000).default(5),
});
export type RiskSettings = z.infer<typeof riskSettingsSchema>;

export const DEFAULT_RISK: RiskSettings = riskSettingsSchema.parse({});

export function parseRisk(value: unknown): RiskSettings {
  const parsed = riskSettingsSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_RISK;
}

export const userSettingsSchema = z.object({
  tradingMode: z.enum(["AUTO", "SIGNAL"]).optional(),
  accountType: z.enum(["DEMO", "REAL"]).optional(),
  confirmReal: z.boolean().optional(),
  allowManagedTrading: z.boolean().optional(),
  language: localeSchema.optional(),
  username: z.string().trim().min(2).max(32).regex(/^[\p{L}\p{N}_.\- ]+$/u).optional(),
  riskSettings: riskSettingsSchema.optional(),
});

export const autoTradingSchema = z.object({
  action: z.enum(["start", "stop"]),
  acceptRisk: z.boolean().optional(),
});

export const manualTradeSchema = z.object({
  commandId: z.string().uuid(),
  signalId: z.string().min(1).max(64).optional(),
  assetId: z.number().int().positive(),
  direction: z.enum(["UP", "DOWN"]),
  expiry: z.number().int().min(15).max(3600),
  amount: z.number().positive().max(100_000),
  confirm: z.literal(true),
});

export const verifyPaymentSchema = z.object({ paymentId: z.coerce.number().int().positive() });

export const developerLoginSchema = z.object({ password: z.string().min(1).max(512) });

export const tokenAdjustSchema = z.object({
  operation: z.enum(["ADMIN_ADD", "ADMIN_REMOVE"]),
  amount: z.number().int().positive().max(10_000_000),
  reason: z.string().trim().min(3).max(500),
  operationId: z.string().uuid(),
});

export const accessChangeSchema = z.object({
  action: z.enum(["GRANT", "BLOCK", "RESTORE", "SUSPEND", "BLOCK_AUTO", "UNBLOCK_AUTO", "ALLOW_SIGNALS", "DENY_SIGNALS", "RECHECK", "MAKE_BLOGGER", "REMOVE_BLOGGER"]),
  reason: z.string().trim().min(3).max(500),
});

export const signalSchema = z.object({
  assetId: z.number().int().positive().optional(),
  pair: z.string().trim().min(2).max(32),
  direction: z.enum(["UP", "DOWN"]),
  expiry: z.number().int().min(15).max(3600),
  comment: z.string().trim().max(500).optional(),
  startAt: z.string().datetime().optional(),
  audience: z.enum(["ALL", "ACTIVE_ONLY", "GROUP"]).default("ACTIVE_ONLY"),
  groupId: z.string().optional(),
});

export const managedTradeSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1).max(500),
  assetId: z.number().int().positive(),
  pair: z.string().min(2).max(32),
  direction: z.enum(["UP", "DOWN"]),
  expiry: z.number().int().min(15).max(3600),
  amount: z.number().positive().max(100_000),
});

export const managedExecuteSchema = managedTradeSchema.extend({
  batchId: z.string().uuid(),
  confirm: z.literal(true),
});
