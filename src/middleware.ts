import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge middleware.
 *  - The admin panel is hidden: /developer and /api/developer answer 404 unless the browser
 *    first opened the secret entry path ADMIN_ENTRY_PATH (e.g. /ss-9f2k…), which sets a gate cookie.
 *  - Cheap cookie-presence redirects; real authorization happens on the server for every request.
 */
const GATE_COOKIE = "ss_gate";

function entryPath(): string | null {
  const raw = (process.env.ADMIN_ENTRY_PATH ?? "").trim();
  if (!raw || raw === "/" || raw.startsWith("/developer")) return null;
  return raw.startsWith("/") ? raw.replace(/\/+$/, "") : `/${raw.replace(/\/+$/, "")}`;
}

async function gateToken(entry: string): Promise<string> {
  const data = new TextEncoder().encode(`smart-signal-admin-gate:${entry}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const entry = entryPath();

  if (entry && pathname === entry) {
    const res = NextResponse.redirect(new URL("/developer/login", req.url));
    res.cookies.set(GATE_COOKIE, await gateToken(entry), {
      httpOnly: true,
      secure: req.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  const isAdmin = pathname === "/developer" || pathname.startsWith("/developer/") || pathname.startsWith("/api/developer");
  if (isAdmin && entry && req.cookies.get(GATE_COOKIE)?.value !== (await gateToken(entry))) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
    return NextResponse.rewrite(new URL("/__not-found", req.url));
  }

  if (pathname.startsWith("/dashboard") && !req.cookies.get("ss_session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (pathname.startsWith("/developer") && pathname !== "/developer/login" && !req.cookies.get("ss_dev") && !req.cookies.get("ss_session")) {
    return NextResponse.redirect(new URL("/developer/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|gif|css|js|txt|xml|woff2?)$).*)"],
};
