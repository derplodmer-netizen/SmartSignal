import type { BinaryPair } from "./types";

/**
 * Which Binodex pairs the platform offers: only currency pairs (OTC and official/market)
 * with payout ≥ MIN_PAIR_PAYOUT (default 80 %). Crypto, stocks, commodities and indices are hidden.
 */
export const MIN_PAIR_PAYOUT = (() => {
  const v = Number(process.env.MIN_PAIR_PAYOUT);
  return Number.isFinite(v) && v > 0 && v <= 100 ? v : 80;
})();

const FIAT = new Set(
  "USD EUR GBP JPY CHF AUD CAD NZD CNY CNH HKD SGD SEK NOK DKK PLN TRY ZAR MXN RUB INR BRL KRW THB IDR MYR PHP ILS CZK HUF RON BGN AED SAR QAR KWD BHD OMR JOD EGP MAD TND NGN KES UAH KZT ARS CLP COP PEN VND PKR BDT LBP YER TWD".split(" "),
);
const NON_CURRENCY_TYPE = /crypto|stock|share|equit|commod|metal|index|indic|energy|etf/i;

export function isOtcPair(p: Pick<BinaryPair, "symbol" | "is_otc">): boolean {
  return Boolean(p.is_otc) || /OTC/i.test(p.symbol);
}

/** "EUR/USD", "EUR/USD-OTC", "EURUSD OTC" → ["EUR","USD"] when both sides are fiat currencies. */
export function currencyCodes(symbol: string): [string, string] | null {
  const clean = symbol.toUpperCase().replace(/[\s_-]*\(?OTC\)?/g, "").replace(/[^A-Z/]/g, "");
  const m = /^([A-Z]{3})\/?([A-Z]{3})$/.exec(clean);
  if (!m || !FIAT.has(m[1]) || !FIAT.has(m[2])) return null;
  return [m[1], m[2]];
}

export function isCurrencyPair(p: Pick<BinaryPair, "symbol" | "type">): boolean {
  if (p.type && NON_CURRENCY_TYPE.test(p.type)) return false;
  return currencyCodes(p.symbol) !== null;
}

export function isOfferedPair(p: BinaryPair): boolean {
  return isCurrencyPair(p) && Number(p.payout) >= MIN_PAIR_PAYOUT;
}

/** TradingView symbol for an official (non-OTC) currency pair, e.g. EUR/USD → FX_IDC:EURUSD. */
export function tradingViewSymbol(symbol: string): string | null {
  const c = currencyCodes(symbol);
  return c ? `FX_IDC:${c[0]}${c[1]}` : null;
}
