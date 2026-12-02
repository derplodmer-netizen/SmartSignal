import { env } from "@/lib/env";

/** Error returned by the Broker API. Body format: { error: { message, details: { code, ... } } } */
export class BrokerApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "BrokerApiError";
  }

  /** Machine-readable code from details.code (branch on this, not on the message text). */
  get code(): string | undefined {
    const d = this.details as { code?: unknown } | undefined;
    return typeof d?.code === "string" ? d.code : undefined;
  }
}

export type FetchImpl = typeof fetch;

export interface BrokerFetchOptions extends Omit<RequestInit, "body"> {
  token?: string;
  body?: unknown;
  timeoutMs?: number;
  fetchImpl?: FetchImpl;
  baseUrl?: string;
}

export async function brokerFetch<T>(path: string, options: BrokerFetchOptions = {}): Promise<T> {
  const { token, body, timeoutMs = 15_000, fetchImpl = fetch, baseUrl, headers, ...rest } = options;
  const url = `${baseUrl ?? env.broker.apiUrl}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetchImpl(url, {
      ...rest,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new BrokerApiError(
      controller.signal.aborted ? "Binodex API timeout" : "Binodex API unreachable",
      0,
      { code: controller.signal.aborted ? "TIMEOUT" : "NETWORK_ERROR", cause: String(error) },
    );
  } finally {
    clearTimeout(timer);
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: { message?: string; details?: unknown } }) | null;
  if (!res.ok) {
    throw new BrokerApiError(data?.error?.message || `Binodex API ${res.status}`, res.status, data?.error?.details);
  }
  return data as T;
}
