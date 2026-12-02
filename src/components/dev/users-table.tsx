"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, Input, Skeleton, Table, Td } from "@/components/ui";
import { AccessBadge } from "@/components/dashboard/widgets";
import { useI18n } from "@/lib/i18n/client";
import { useFetch } from "@/lib/hooks";

export interface DevUser {
  id: string;
  binodexUserId: string;
  email: string;
  username: string;
  role: "USER" | "BLOGGER";
  createdAt: string;
  lastActiveAt: string | null;
  accessStatus: string;
  tokenBalance: number;
  trades: number;
  autoTradingEnabled: boolean;
  autoTradingBlocked: boolean;
  allowManagedTrading: boolean;
  tradingMode: string;
  accountType: string;
  connection: string | null;
  tradingPermission: string;
}

/** Searchable users table. Optional multi-select (managed trading) and per-row action. */
export function UsersTable({
  selectable,
  selected,
  onSelect,
  status,
  action,
  reloadKey,
}: {
  selectable?: boolean;
  selected?: string[];
  onSelect?: (ids: string[]) => void;
  status?: string;
  action?: (u: DevUser) => React.ReactNode;
  reloadKey?: number;
}) {
  const { t, fmtDate } = useI18n();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => { setQuery(q); setPage(0); }, 350);
    return () => clearTimeout(id);
  }, [q]);
  const res = useFetch<{ total: number; users: DevUser[] }>(
    `/api/developer/users?q=${encodeURIComponent(query)}&page=${page}${status ? `&status=${status}` : ""}`,
    [query, page, status, reloadKey],
  );
  const c = (k: string) => t(`dev.users.cols.${k}`);
  const sel = new Set(selected ?? []);
  const pages = res.data ? Math.max(1, Math.ceil(res.data.total / 50)) : 1;
  const allOnPage = res.data?.users.every((u) => sel.has(u.id)) ?? false;

  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-white/5 p-4">
        <Search className="h-4 w-4 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("dev.users.searchPlaceholder")} className="border-0 bg-transparent focus:ring-0" />
      </div>
      {!res.data ? (
        <div className="p-5"><Skeleton className="h-40" /></div>
      ) : (
        <Table
          head={[
            ...(selectable
              ? [<input key="all" type="checkbox" className="accent-[#3d7bff]" checked={allOnPage && res.data.users.length > 0} onChange={(e) => {
                  const ids = res.data!.users.map((u) => u.id);
                  onSelect?.(e.target.checked ? Array.from(new Set([...sel, ...ids])) : [...sel].filter((x) => !ids.includes(x)));
                }} />]
              : []),
            c("binodexId"), c("email"), c("username"), c("registered"), c("trades"), c("tokens"), c("access"), c("auto"), c("lastActive"), "",
          ]}
          empty={res.data.users.length === 0 ? <EmptyState text={t("common.empty")} /> : undefined}
        >
          {res.data.users.map((u) => (
            <tr key={u.id} className={sel.has(u.id) ? "bg-signal/[0.04]" : undefined}>
              {selectable && (
                <Td>
                  <input type="checkbox" className="accent-[#3d7bff]" checked={sel.has(u.id)} onChange={(e) => onSelect?.(e.target.checked ? [...sel, u.id] : [...sel].filter((x) => x !== u.id))} />
                </Td>
              )}
              <Td className="font-mono">{u.binodexUserId}</Td>
              <Td className="max-w-[200px] truncate">{u.email}</Td>
              <Td>
                <span className="flex items-center gap-1.5">
                  {u.username}
                  {u.role === "BLOGGER" && <Badge tone="yellow">{t("dev.roleBlogger")}</Badge>}
                </span>
              </Td>
              <Td className="text-muted">{fmtDate(u.createdAt)}</Td>
              <Td className="font-mono">{u.trades}</Td>
              <Td className="font-mono">{u.tokenBalance}</Td>
              <Td><AccessBadge status={u.accessStatus} /></Td>
              <Td>{u.autoTradingBlocked ? <Badge tone="red">BLOCKED</Badge> : u.autoTradingEnabled ? <Badge tone="green">ON</Badge> : <Badge>OFF</Badge>}</Td>
              <Td className="text-muted">{u.lastActiveAt ? fmtDate(u.lastActiveAt) : "—"}</Td>
              <Td>{action ? action(u) : <Link href={`/developer/users/${u.id}`} className="text-signal hover:underline">{t("dev.users.open")}</Link>}</Td>
            </tr>
          ))}
        </Table>
      )}
      {res.data && pages > 1 && (
        <div className="flex items-center justify-end gap-2 border-t border-white/5 px-4 py-3 text-sm text-muted">
          <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("common.prev")}</Button>
          <span>{page + 1}/{pages}</span>
          <Button size="sm" variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{t("common.next")}</Button>
        </div>
      )}
    </Card>
  );
}
