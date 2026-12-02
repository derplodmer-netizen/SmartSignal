import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

/** Client-side JSON fetch with a unified error shape ({ error: { code, message } }). */
export async function apiFetch<T>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<ApiResult<T>> {
  const { json, ...rest } = init;
  try {
    const res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
      return { ok: false, status: res.status, code: err?.code ?? (data as { code?: string })?.code ?? "ERROR", message: err?.message ?? `HTTP ${res.status}` };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, code: "NETWORK", message: "Network error" };
  }
}

export function fmtExpiry(sec: number, t: (k: string) => string): string {
  if (sec < 60) return `${sec} ${t("common.sec")}`;
  if (sec % 60 === 0) return `${sec / 60} ${t("common.min")}`;
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

export function money(value: number, digits = 2): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toFixed(digits)}`;
}

export function newId(): string {
  return crypto.randomUUID();
}
