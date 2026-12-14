import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { brokerFetch, BrokerApiError } from "@/lib/binodex/http";
import { withUserToken } from "@/lib/binodex/tokens";
import type { BrokerPayment } from "@/lib/binodex/types";
import { applyTokenChangeTx, tokensForUsd } from "./tokens";
import { getPlatformSettings } from "./settings";

/**
 * Deposit confirmation. Browser SDK events are only a hint WHEN to check.
 * The backend reads GET /v1/broker/user/payments/{id} with the user's own token:
 * another user's payment answers 404, so ownership is enforced by Binodex.
 */

export type DepositDecision =
  | { ok: true; amountUsd: number; tokens: number }
  | { ok: false; reason: "NOT_DEPOSIT" | "NOT_COMPLETED" | "RATE_NOT_SET" | "BELOW_MINIMUM"; status?: string };

export function evaluateDeposit(
  payment: Pick<BrokerPayment, "type" | "status" | "sum">,
  rates: { tokensPerUsd: number | null; minDepositUsd: number | null },
): DepositDecision {
  if (payment.type !== "deposit") return { ok: false, reason: "NOT_DEPOSIT" };
  if (payment.status !== "completed") return { ok: false, reason: "NOT_COMPLETED", status: payment.status };
  const tokens = tokensForUsd(Number(payment.sum), rates.tokensPerUsd);
  if (tokens === null) return { ok: false, reason: "RATE_NOT_SET" };
  if (rates.minDepositUsd !== null && Number(payment.sum) < rates.minDepositUsd) return { ok: false, reason: "BELOW_MINIMUM" };
  return { ok: true, amountUsd: Number(payment.sum), tokens };
}

export type VerifyResult =
  | { status: "CREDITED"; tokens: number; amountUsd: number }
  | { status: "ALREADY_PROCESSED" }
  | { status: "PENDING"; paymentStatus: string }
  | { status: "REJECTED"; reason: string }
  | { status: "NOT_FOUND" };

export async function verifyAndCreditDeposit(userId: string, paymentId: number): Promise<VerifyResult> {
  if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return { status: "REJECTED", reason: "INVALID_ID" };
  const binodexPaymentId = String(paymentId);

  const already = await prisma.payment.findUnique({ where: { binodexPaymentId } });
  if (already) return already.userId === userId ? { status: "ALREADY_PROCESSED" } : { status: "NOT_FOUND" };

  let payment: BrokerPayment;
  try {
    payment = await withUserToken(userId, (token) =>
      brokerFetch<BrokerPayment>(`/broker/user/payments/${paymentId}`, { token }),
    );
  } catch (error) {
    if (error instanceof BrokerApiError && error.status === 404) return { status: "NOT_FOUND" };
    throw error;
  }
  if (String(payment.id) !== binodexPaymentId) return { status: "REJECTED", reason: "ID_MISMATCH" };

  const settings = await getPlatformSettings(true);
  const decision = evaluateDeposit(payment, settings);
  if (!decision.ok) {
    if (decision.reason === "NOT_COMPLETED") return { status: "PENDING", paymentStatus: decision.status ?? payment.status };
    if (decision.reason === "BELOW_MINIMUM") {
      // Record it so it is not re-checked forever; 0 tokens.
      await prisma.payment
        .create({
          data: {
            userId,
            binodexPaymentId,
            amountUsd: new Prisma.Decimal(payment.sum),
            tokensPerUsd: new Prisma.Decimal(settings.tokensPerUsd ?? 0),
            creditedTokens: 0,
            status: "below_minimum",
          },
        })
        .catch(() => undefined);
    }
    // RATE_NOT_SET: not recorded, so it can be credited later once the rate is configured.
    return { status: "REJECTED", reason: decision.reason };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          userId,
          binodexPaymentId,
          amountUsd: new Prisma.Decimal(decision.amountUsd),
          tokensPerUsd: new Prisma.Decimal(settings.tokensPerUsd ?? 0),
          creditedTokens: decision.tokens,
          status: "completed",
        },
      });
      if (decision.tokens > 0) {
        await applyTokenChangeTx(tx, {
          userId,
          delta: decision.tokens,
          type: "DEPOSIT_CREDIT",
          description: `Binodex deposit #${binodexPaymentId}: $${decision.amountUsd.toFixed(2)}`,
          referenceId: `payment:${binodexPaymentId}`,
        });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { status: "ALREADY_PROCESSED" };
    throw error;
  }
  await prisma.notification
    .create({
      data: { userId, type: "DEPOSIT", title: "deposit.credited", body: `${decision.tokens}` },
    })
    .catch(() => undefined);
  return { status: "CREDITED", tokens: decision.tokens, amountUsd: decision.amountUsd };
}

/** True once the user has at least one completed deposit (Binodex Pay SDK). */
export async function hasCompletedDeposit(userId: string): Promise<boolean> {
  return (await prisma.payment.count({ where: { userId, status: "completed" } })) > 0;
}

/**
 * DEMO trading is locked until the first completed deposit (admin setting demoRequiresDeposit).
 * Trader-bloggers are exempt.
 */
export async function isDemoLocked(user: { id: string; role: string }, demoRequiresDeposit: boolean): Promise<boolean> {
  if (!demoRequiresDeposit || user.role === "BLOGGER") return false;
  return !(await hasCompletedDeposit(user.id));
}
