import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { signalWhereForUser } from "@/lib/services/signals";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events: pushes "signals", "trades" and "notifications" change events to the dashboard.
 * State lives in PostgreSQL, so it works with any number of app instances on Railway.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  let last = { signals: "", trades: "", notifications: "" };

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

      const tick = async () => {
        try {
          const [sig, trade, notif] = await Promise.all([
            prisma.signal.findFirst({ where: signalWhereForUser(user), orderBy: { updatedAt: "desc" }, select: { id: true, updatedAt: true } }),
            prisma.trade.findFirst({ where: { userId: user.id }, orderBy: [{ closedAt: { sort: "desc", nulls: "last" } }, { openedAt: "desc" }], select: { id: true, status: true, closedAt: true } }),
            prisma.notification.count({ where: { userId: user.id, readAt: null } }),
          ]);
          const s = sig ? `${sig.id}:${sig.updatedAt.getTime()}` : "none";
          const t = trade ? `${trade.id}:${trade.status}:${trade.closedAt?.getTime() ?? 0}` : "none";
          const n = String(notif);
          if (s !== last.signals) send("signals", { changed: last.signals !== "" });
          if (t !== last.trades) send("trades", { changed: last.trades !== "" });
          if (n !== last.notifications) send("notifications", { unread: notif });
          last = { signals: s, trades: t, notifications: n };
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          /* transient DB error — keep the stream alive */
        }
      };
      await tick();
      timer = setInterval(tick, 4000);
      req.signal.addEventListener("abort", () => {
        clearInterval(timer);
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
