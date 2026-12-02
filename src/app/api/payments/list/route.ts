import { json, requireUser, route } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  const payments = await prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return json({
    payments: payments.map((p) => ({ ...p, amountUsd: Number(p.amountUsd), tokensPerUsd: Number(p.tokensPerUsd) })),
  });
});
