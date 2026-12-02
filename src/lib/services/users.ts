import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import type { OAuthTokenResponse } from "@/lib/binodex/types";
import { saveTokenPair } from "@/lib/binodex/tokens";
import { DEFAULT_RISK } from "@/lib/validation";
import { verifyReferral } from "./access";
import { activity } from "./journal";

/** Create or update the Smart Signal user after a successful Binodex OAuth exchange. */
export async function upsertUserFromOAuth(data: OAuthTokenResponse, language: string) {
  const binodexUserId = String(data.user.id);
  const email = String(data.user.email ?? "").slice(0, 254);
  const nickname = (data.user.nickname || email.split("@")[0] || `trader${binodexUserId}`).slice(0, 32);
  const bloggerByEnv = env.bloggerBinodexIds.has(binodexUserId);

  const user = await prisma.user.upsert({
    where: { binodexUserId },
    create: {
      binodexUserId,
      email,
      username: nickname,
      avatar: data.avatar ?? null,
      language,
      role: bloggerByEnv ? "BLOGGER" : "USER",
      isPartnerClient: Boolean(data.user.is_partner_client),
      settings: { create: { riskSettings: DEFAULT_RISK, language } },
      tokenBalance: { create: { balance: 0 } },
    },
    update: {
      email,
      avatar: data.avatar ?? undefined,
      isPartnerClient: Boolean(data.user.is_partner_client),
      lastActiveAt: new Date(),
      // ENV can grant the role; it never removes a role granted in the panel.
      ...(bloggerByEnv ? { role: "BLOGGER" as const } : {}),
    },
  });
  await prisma.userSettings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, riskSettings: DEFAULT_RISK, language },
    update: {},
  });

  await saveTokenPair(user.id, data, { canTrade: data.user.restrictions?.can_trade ?? null });

  // Referral verification through Partner API (never grants access on is_partner_client alone).
  // Bloggers skip it (see verifyReferral).
  const { status, check } = await verifyReferral(user.id);
  await activity(user.id, "LOGIN", `Signed in via Binodex. Referral check: ${check.status}. Access: ${status}`);
  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { role: true } });
  return { ...user, role: fresh.role, accessStatus: status };
}
