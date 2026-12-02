import { env } from "@/lib/env";
import type { FetchImpl } from "./http";
import type { PartnerTraderStats } from "./types";

/**
 * Partner API (read-only). Used ONLY to confirm that a Binodex user belongs to our partner account.
 * GET /v1/partner-api/stats/trader/{id} → 200 { data } if attributed, 404 USER_NOT_FOUND otherwise.
 */

export type AttributionResult =
  | { status: "VERIFIED"; stats: PartnerTraderStats }
  | { status: "NOT_ATTRIBUTED" }
  | { status: "UNAVAILABLE"; reason: string };

export async function checkTraderAttribution(
  binodexUserId: string,
  opts: { apiKey?: string; apiUrl?: string; fetchImpl?: FetchImpl } = {},
): Promise<AttributionResult> {
  const apiKey = opts.apiKey ?? env.partner.apiKey;
  const apiUrl = opts.apiUrl ?? env.partner.apiUrl;
  const fetchImpl = opts.fetchImpl ?? fetch;
  if (!apiKey) return { status: "UNAVAILABLE", reason: "PARTNER_API_KEY not configured" };
  if (!/^\d+$/.test(binodexUserId)) return { status: "UNAVAILABLE", reason: "invalid user id" };

  try {
    const res = await fetchImpl(`${apiUrl}/partner-api/stats/trader/${binodexUserId}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as { data?: PartnerTraderStats; reason?: string } | null;
    if (res.ok && body?.data) {
      // Defensive: the returned uid must match the requested id.
      if (String(body.data.uid) !== binodexUserId) return { status: "UNAVAILABLE", reason: "uid mismatch" };
      return { status: "VERIFIED", stats: body.data };
    }
    if (res.status === 404) return { status: "NOT_ATTRIBUTED" };
    return { status: "UNAVAILABLE", reason: `Partner API ${res.status}${body?.reason ? ` ${body.reason}` : ""}` };
  } catch (error) {
    return { status: "UNAVAILABLE", reason: error instanceof Error ? error.message : "network error" };
  }
}
