/**
 * Pair rotation for automatic picks.
 * Strength scores come in coarse steps, so many pairs tie; always taking "the best" made the
 * same high-payout pair win every time. Instead:
 *  1. keep the candidates close to the best reading (within `band` strength points),
 *  2. drop pairs that were picked recently (if anything else is left),
 *  3. choose randomly, stronger readings weighted higher.
 */
export interface Candidate {
  symbol: string;
  strength: number;
}

export function pickDiverse<T extends Candidate>(items: T[], recent: string[], rand: () => number = Math.random, band = 10): T | null {
  if (!items.length) return null;
  const top = Math.max(...items.map((i) => i.strength));
  const pool = items.filter((i) => i.strength >= top - band);
  const recentSet = new Set(recent);
  let choices = pool.filter((i) => !recentSet.has(i.symbol));
  if (!choices.length) choices = items.filter((i) => !recentSet.has(i.symbol) && i.strength >= top - 2 * band);
  if (!choices.length) choices = pool;
  const weights = choices.map((c) => Math.max(1, c.strength - 45));
  let x = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choices.length; i++) {
    x -= weights[i];
    if (x <= 0) return choices[i];
  }
  return choices[choices.length - 1];
}
