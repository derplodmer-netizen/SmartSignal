import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge middleware: cheap cookie-presence redirects only.
 * Real authorization happens on the server for every page and API request.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/dashboard") && !req.cookies.get("ss_session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (pathname.startsWith("/developer") && pathname !== "/developer/login" && !req.cookies.get("ss_dev") && !req.cookies.get("ss_session")) {
    return NextResponse.redirect(new URL("/developer/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/developer/:path*"] };
