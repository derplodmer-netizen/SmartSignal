import { vi } from "vitest";

/** fetch mock that records calls and answers with the given status/body. */
export function mockFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

/**
 * Minimal in-memory stand-in for a Prisma transaction client, implementing exactly what
 * applyTokenChangeTx uses (TokenBalance / TokenTransaction + the conditional UPDATE).
 */
export function fakeTokenTx(initial: Record<string, number> = {}) {
  const balances = new Map(Object.entries(initial));
  const txs = new Map<string, { id: string; referenceId: string; amount: number; type: string }>();
  let seq = 0;
  const tx = {
    tokenTransaction: {
      findUnique: async ({ where }: { where: { referenceId: string } }) => txs.get(where.referenceId) ?? null,
      create: async ({ data }: { data: { referenceId: string; amount: number; type: string } }) => {
        if (txs.has(data.referenceId)) throw Object.assign(new Error("unique"), { code: "P2002" });
        const row = { id: `tx${++seq}`, ...data };
        txs.set(data.referenceId, row);
        return row;
      },
    },
    tokenBalance: {
      upsert: async ({ where }: { where: { userId: string } }) => {
        if (!balances.has(where.userId)) balances.set(where.userId, 0);
        return { userId: where.userId, balance: balances.get(where.userId) };
      },
      findUnique: async ({ where }: { where: { userId: string } }) =>
        balances.has(where.userId) ? { userId: where.userId, balance: balances.get(where.userId)! } : null,
    },
    // Emulates: UPDATE … SET balance = balance + $delta WHERE userId = $user AND balance + $delta >= 0 RETURNING balance
    $queryRaw: async (_strings: TemplateStringsArray, ...values: unknown[]) => {
      const [delta, userId] = values as [number, string];
      const current = balances.get(userId) ?? 0;
      if (current + delta < 0) return [];
      balances.set(userId, current + delta);
      return [{ balance: current + delta }];
    },
  };
  return { tx, balances, txs };
}
