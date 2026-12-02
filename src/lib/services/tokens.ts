import { Prisma, type TokenTxType } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * TokenService — internal Smart Signal tokens (access credits).
 * NOT cryptocurrency, NOT Binodex funds, never shown as trading-account money.
 *
 * Guarantees:
 *  - every change is a TokenTransaction row (balanceBefore / balanceAfter);
 *  - atomic conditional UPDATE → balance can never go negative (+ CHECK constraint in SQL);
 *  - referenceId is UNIQUE → the same operation can never be applied twice.
 */

export class InsufficientTokensError extends Error {
  constructor(public balance: number, public required: number) {
    super(`Insufficient tokens: have ${balance}, need ${required}`);
    this.name = "InsufficientTokensError";
  }
}

export interface TokenChange {
  userId: string;
  delta: number; // integer, + credit / - debit
  type: TokenTxType;
  description: string;
  referenceId: string;
  createdBy?: string | null;
}

export type TokenChangeResult =
  | { applied: true; balanceBefore: number; balanceAfter: number; transactionId: string }
  | { applied: false; duplicate: true; transactionId: string };

type Tx = Prisma.TransactionClient;

/** Apply inside an existing transaction (used by payments / trades so everything commits together). */
export async function applyTokenChangeTx(tx: Tx, change: TokenChange): Promise<TokenChangeResult> {
  if (!Number.isInteger(change.delta) || change.delta === 0) throw new Error("Token delta must be a non-zero integer");
  if (!change.referenceId) throw new Error("referenceId is required");

  const existing = await tx.tokenTransaction.findUnique({ where: { referenceId: change.referenceId } });
  if (existing) return { applied: false, duplicate: true, transactionId: existing.id };

  await tx.tokenBalance.upsert({ where: { userId: change.userId }, create: { userId: change.userId, balance: 0 }, update: {} });

  const rows = await tx.$queryRaw<Array<{ balance: number }>>`
    UPDATE "TokenBalance"
       SET "balance" = "balance" + ${change.delta}, "updatedAt" = NOW()
     WHERE "userId" = ${change.userId} AND "balance" + ${change.delta} >= 0
 RETURNING "balance"`;

  if (rows.length === 0) {
    const current = await tx.tokenBalance.findUnique({ where: { userId: change.userId } });
    throw new InsufficientTokensError(current?.balance ?? 0, Math.abs(change.delta));
  }
  const balanceAfter = Number(rows[0].balance);
  const balanceBefore = balanceAfter - change.delta;
  const created = await tx.tokenTransaction.create({
    data: {
      userId: change.userId,
      type: change.type,
      amount: change.delta,
      balanceBefore,
      balanceAfter,
      description: change.description.slice(0, 500),
      referenceId: change.referenceId,
      createdBy: change.createdBy ?? null,
    },
  });
  return { applied: true, balanceBefore, balanceAfter, transactionId: created.id };
}

/** Standalone atomic change. Concurrent duplicates (unique violation) resolve to `duplicate`. */
export async function applyTokenChange(change: TokenChange): Promise<TokenChangeResult> {
  try {
    return await prisma.$transaction((tx) => applyTokenChangeTx(tx, change), {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.tokenTransaction.findUnique({ where: { referenceId: change.referenceId } });
      if (existing) return { applied: false, duplicate: true, transactionId: existing.id };
    }
    throw error;
  }
}

export async function getTokenBalance(userId: string): Promise<number> {
  const row = await prisma.tokenBalance.findUnique({ where: { userId } });
  return row?.balance ?? 0;
}

/** Tokens credited for a deposit. Returns null when no rate is configured (→ credit nothing). */
export function tokensForUsd(amountUsd: number, tokensPerUsd: number | null): number | null {
  if (tokensPerUsd === null || !(tokensPerUsd > 0)) return null;
  if (!(amountUsd > 0)) return 0;
  return Math.floor(Math.round(amountUsd * 100) * tokensPerUsd / 100);
}
