import { isIP } from "node:net";

function first(headers: Headers, name: string): string {
  return (headers.get(name) ?? "").split(",")[0].trim();
}

/** Client IP as seen behind Railway's proxy (first X-Forwarded-For entry). */
export function clientIp(headers: Headers): string | null {
  const candidate = first(headers, "cf-connecting-ip") || first(headers, "x-real-ip") || first(headers, "x-forwarded-for");
  return candidate && isIP(candidate) ? candidate : null;
}

export function publicOrigin(headers: Headers, fallback: string): string {
  const host = first(headers, "x-forwarded-host") || first(headers, "host");
  if (!host) return fallback;
  const proto = first(headers, "x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
