/**
 * Official Binodex trade / deposit links (Partner API docs → "Deposit and trade links").
 * Opens the terminal with the trade PRE-CONFIGURED. This does NOT open a trade.
 */

export function toPlatformSymbol(symbol: string): string {
  return symbol.replace(/\//g, "_");
}

export function buildTradeLink(opts: {
  platformUrl: string;
  refCode?: string;
  pair: string;
  expirySec?: number;
  amount?: number;
  account?: "demo" | "real";
}): string {
  const url = new URL("/", opts.platformUrl);
  if (opts.refCode) url.searchParams.set("r", opts.refCode);
  url.searchParams.set("pair", toPlatformSymbol(opts.pair));
  if (opts.expirySec) url.searchParams.set("expiry", String(Math.min(3600, Math.max(30, Math.round(opts.expirySec)))));
  if (opts.amount && opts.amount > 0) url.searchParams.set("amount", String(opts.amount));
  if (opts.account) url.searchParams.set("account", opts.account);
  return url.toString();
}

export function buildReferralLink(platformUrl: string, refCode?: string): string {
  const url = new URL("/", platformUrl);
  if (refCode) url.searchParams.set("r", refCode);
  return url.toString();
}
