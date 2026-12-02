import { prisma } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { env } from "@/lib/env";
import { BrokerApiError } from "./http";
import { ACCESS_TOKEN_TTL_FALLBACK_S, REFRESH_TOKEN_TTL_S, refreshTokenPair } from "./oauth";
import type { TokenPair } from "./types";

/** Raised when the user must sign in with Binodex again (refresh token expired / revoked). */
export class ReauthRequiredError extends Error {
  constructor(message = "Binodex session expired, sign in again") {
    super(message);
    this.name = "ReauthRequiredError";
  }
}

const REFRESH_MARGIN_MS = 10 * 60 * 1000;

export function tokenExpiry(pair: Pick<TokenPair, "expires_in">, now = Date.now()) {
  const ttl = pair.expires_in > 0 ? pair.expires_in : ACCESS_TOKEN_TTL_FALLBACK_S;
  return {
    tokenExpiresAt: new Date(now + ttl * 1000),
    refreshExpiresAt: new Date(now + REFRESH_TOKEN_TTL_S * 1000),
  };
}

export function encryptPair(pair: TokenPair) {
  const key = env.tokenEncryptionKey;
  return {
    encryptedAccessToken: encryptSecret(pair.access_token, key),
    encryptedRefreshToken: encryptSecret(pair.refresh_token, key),
  };
}

/** Store (or atomically replace) the whole token pair for a user. */
export async function saveTokenPair(userId: string, pair: TokenPair, extra: { canTrade?: boolean | null } = {}) {
  const data = { ...encryptPair(pair), ...tokenExpiry(pair), connectionStatus: "CONNECTED" as const, lastError: null };
  await prisma.binodexAccount.upsert({
    where: { userId },
    create: { userId, ...data, canTrade: extra.canTrade ?? null },
    update: { ...data, ...(extra.canTrade !== undefined ? { canTrade: extra.canTrade } : {}) },
  });
}

/**
 * Returns a valid access token, refreshing it when it is about to expire.
 * The refresh runs under a row lock (SELECT … FOR UPDATE) so parallel requests / instances
 * never use the same single-use refresh token twice. The pair is replaced atomically.
 */
export async function getValidAccessToken(userId: string): Promise<string> {
  const key = env.tokenEncryptionKey;
  const account = await prisma.binodexAccount.findUnique({ where: { userId } });
  if (!account || account.connectionStatus === "REVOKED" || account.connectionStatus === "EXPIRED") {
    throw new ReauthRequiredError();
  }
  if (account.tokenExpiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
    return decryptSecret(account.encryptedAccessToken, key);
  }

  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "BinodexAccount" WHERE "userId" = ${userId} FOR UPDATE`;
      const fresh = await tx.binodexAccount.findUnique({ where: { userId } });
      if (!fresh) throw new ReauthRequiredError();
      // Another request refreshed while we waited for the lock.
      if (fresh.tokenExpiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS) {
        return decryptSecret(fresh.encryptedAccessToken, key);
      }
      if (fresh.refreshExpiresAt.getTime() <= Date.now()) {
        await tx.binodexAccount.update({ where: { userId }, data: { connectionStatus: "EXPIRED" } });
        throw new ReauthRequiredError();
      }
      let pair: TokenPair;
      try {
        pair = await refreshTokenPair(decryptSecret(fresh.encryptedRefreshToken, key));
      } catch (error) {
        if (error instanceof BrokerApiError && (error.status === 400 || error.status === 401)) {
          await tx.binodexAccount.update({
            where: { userId },
            data: { connectionStatus: "EXPIRED", lastError: `refresh ${error.status}` },
          });
          throw new ReauthRequiredError();
        }
        throw error;
      }
      await tx.binodexAccount.update({
        where: { userId },
        data: { ...encryptPair(pair), ...tokenExpiry(pair), connectionStatus: "CONNECTED", lastError: null },
      });
      return pair.access_token;
    },
    { timeout: 20_000, maxWait: 10_000 },
  );
}

/** Call a Broker API function with the user's token; on 401 mark the connection expired. */
export async function withUserToken<T>(userId: string, fn: (token: string) => Promise<T>): Promise<T> {
  const token = await getValidAccessToken(userId);
  try {
    return await fn(token);
  } catch (error) {
    if (error instanceof BrokerApiError && error.status === 401) {
      await prisma.binodexAccount.update({
        where: { userId },
        data: { connectionStatus: "EXPIRED", lastError: "401 from Broker API" },
      });
      throw new ReauthRequiredError();
    }
    throw error;
  }
}
