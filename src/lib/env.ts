/**
 * Server-side environment access. Never import this file from client components
 * (scripts/check-client-secrets.mjs verifies that no secret leaks into the client build).
 * Values are read lazily so `next build` works without secrets.
 */

function str(name: string): string {
  return (process.env[name] ?? "").trim();
}

function required(name: string): string {
  const value = str(name);
  if (!value) throw new ConfigError(name);
  return value;
}

function numOrNull(name: string): number | null {
  const raw = str(name);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export class ConfigError extends Error {
  constructor(public variable: string) {
    super(`Missing environment variable ${variable}`);
  }
}

const trimSlash = (v: string) => v.replace(/\/+$/, "");

export const env = {
  get nodeEnv() {
    return str("NODE_ENV") || "development";
  },
  get isProd() {
    return str("NODE_ENV") === "production";
  },
  get appUrl() {
    return trimSlash(str("APP_URL") || str("NEXT_PUBLIC_APP_URL") || "http://localhost:3000");
  },
  get demoMode() {
    return str("DEMO_MODE") === "true";
  },
  broker: {
    get clientId() {
      return required("BROKER_CLIENT_ID");
    },
    get clientSecret() {
      return required("BROKER_CLIENT_SECRET");
    },
    get redirectUri() {
      return required("BROKER_REDIRECT_URI");
    },
    get wsUrl() {
      return trimSlash(str("BROKER_WS_URL") || "https://broker-ws.binodex.app");
    },
    get apiUrl() {
      return trimSlash(str("BROKER_API_URL") || "https://api.binodex.app/v1");
    },
    get platformUrl() {
      return trimSlash(str("BINODEX_PLATFORM_URL") || "https://binodex.app");
    },
    get refCode() {
      return str("BINODEX_REF_CODE");
    },
    get tradingEnabledByEnv() {
      return str("BINODEX_TRADING_ENABLED") === "true";
    },
    get configured() {
      return Boolean(str("BROKER_CLIENT_ID") && str("BROKER_CLIENT_SECRET") && str("BROKER_REDIRECT_URI"));
    },
  },
  partner: {
    get apiKey() {
      return str("PARTNER_API_KEY");
    },
    get apiUrl() {
      return trimSlash(str("PARTNER_API_URL") || "https://api.binopartner.com/v1");
    },
  },
  /** Binodex user IDs that automatically get the BLOGGER role on sign-in (comma separated). */
  get bloggerBinodexIds(): Set<string> {
    return new Set(str("BLOGGER_BINODEX_IDS").split(/[\s,;]+/).filter((x) => /^\d+$/.test(x)));
  },
  get developerPassword() {
    return str("DEVELOPER_ACCESS_PASSWORD");
  },
  get sessionSecret() {
    const value = required("SESSION_SECRET");
    if (value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
    return value;
  },
  get tokenEncryptionKey() {
    return required("TOKEN_ENCRYPTION_KEY");
  },
  tokens: {
    get perUsd() {
      return numOrNull("TOKENS_PER_USD");
    },
    get minDepositUsd() {
      return numOrNull("MIN_DEPOSIT_USD");
    },
    get minBalanceForTrade() {
      return numOrNull("MIN_TOKEN_BALANCE_FOR_TRADE");
    },
    get perTrade() {
      return numOrNull("TOKENS_PER_TRADE");
    },
  },
  get defaultLanguage() {
    return str("DEFAULT_LANGUAGE") || "en";
  },
};
