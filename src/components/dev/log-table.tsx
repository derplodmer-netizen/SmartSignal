"use client";

import { Badge, Card, EmptyState, Skeleton, Table, Td } from "@/components/ui";
import { useI18n } from "@/lib/i18n/client";
import { useFetch } from "@/lib/hooks";

type Row = Record<string, unknown> & {
  id: string;
  createdAt: string;
  user?: { binodexUserId: string; username: string } | null;
  targetUser?: { binodexUserId: string; username: string } | null;
};

/** Shared log viewer for /api/developer/logs?kind=… */
export function LogTable({ kind }: { kind: "audit" | "commands" | "tokens" | "logins" }) {
  const { t, fmtDate } = useI18n();
  const res = useFetch<{ items: Row[] }>(`/api/developer/logs?kind=${kind}`, [kind]);
  const c = (k: string) => t(`dev.logs.cols.${k}`);
  if (!res.data) return <Skeleton className="h-64" />;
  const who = (r: Row) => {
    const u = r.user ?? r.targetUser;
    return u ? `${u.username} (${u.binodexUserId})` : "—";
  };
  return (
    <Card>
      {kind === "commands" ? (
        <Table head={[c("date"), c("command"), c("user"), c("status"), c("description")]} empty={res.data.items.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
          {res.data.items.map((r) => (
            <tr key={r.id}>
              <Td className="text-muted">{fmtDate(r.createdAt)}</Td>
              <Td className="max-w-[260px] truncate font-mono text-xs">{String(r.commandId)}</Td>
              <Td>{who(r)}</Td>
              <Td><Badge tone={r.status === "SUCCEEDED" ? "green" : r.status === "FAILED" ? "red" : "gray"}>{String(r.status)}</Badge></Td>
              <Td className="max-w-[320px] truncate text-muted">{String(r.error ?? "")}</Td>
            </tr>
          ))}
        </Table>
      ) : kind === "tokens" ? (
        <Table head={[c("date"), c("user"), c("action"), "±", c("description")]} empty={res.data.items.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
          {res.data.items.map((r) => (
            <tr key={r.id}>
              <Td className="text-muted">{fmtDate(r.createdAt)}</Td>
              <Td>{who(r)}</Td>
              <Td><Badge>{t(`dash.tokens.types.${String(r.type)}`)}</Badge></Td>
              <Td className={Number(r.amount) > 0 ? "font-mono text-profit" : "font-mono text-loss"}>{Number(r.amount) > 0 ? "+" : ""}{String(r.amount)}</Td>
              <Td className="max-w-[320px] truncate text-muted">{String(r.description)}</Td>
            </tr>
          ))}
        </Table>
      ) : (
        <Table head={[c("date"), c("action"), c("user"), c("description")]} empty={res.data.items.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}>
          {res.data.items.map((r) => (
            <tr key={r.id}>
              <Td className="text-muted">{fmtDate(r.createdAt)}</Td>
              <Td><Badge tone={String(r.action).includes("FAILED") || String(r.action).includes("LOCK") ? "red" : "gray"}>{String(r.action)}</Badge></Td>
              <Td>{who(r)}</Td>
              <Td className="max-w-[420px] truncate text-muted">{String(r.description)}{r.ip ? ` · ${String(r.ip)}` : ""}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
