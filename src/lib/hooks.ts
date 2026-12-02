"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "./utils";
import { DICTIONARIES } from "./i18n/config";

/** Minimal data hook: loading / error / data / reload. */
export function useFetch<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!url) return;
    const id = ++seq.current;
    setLoading(true);
    const res = await apiFetch<T>(url);
    if (id !== seq.current) return;
    if (res.ok) {
      setData(res.data);
      setError(null);
    } else setError({ code: res.code, message: res.message });
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

/** Subscribes to the dashboard SSE stream (/api/stream). */
export function useStream(handlers: Partial<Record<"signals" | "trades" | "notifications", (data: unknown) => void>>) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      es = new EventSource("/api/stream");
      for (const ev of ["signals", "trades", "notifications"] as const) {
        es.addEventListener(ev, (e) => {
          try {
            ref.current[ev]?.(JSON.parse((e as MessageEvent).data));
          } catch {}
        });
      }
      es.onerror = () => {
        es?.close();
        retry = setTimeout(connect, 5000);
      };
    };
    connect();
    return () => {
      clearTimeout(retry);
      es?.close();
    };
  }, []);
}

/** Human message for an API error code (falls back to the server message). */
export function errorText(t: (k: string) => string, code: string, message?: string): string {
  const key = `errors.${code}`;
  const translated = t(key);
  if (translated !== key && (DICTIONARIES.en.errors as Record<string, string>)[code] !== undefined) return translated;
  if (code === "NETWORK") return t("errors.network");
  return message || t("errors.generic");
}
