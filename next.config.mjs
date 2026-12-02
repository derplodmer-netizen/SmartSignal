/** @type {import('next').NextConfig} */

// Content-Security-Policy: Binodex payment domains from the Broker API docs (section "Безопасность и CSP").
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data: https://binodex.app https://binrus.org",
  "connect-src 'self' https://api.binodex.app https://api.binrus.org https://broker-ws.binodex.app wss://broker-ws.binodex.app",
  "frame-src https://binodex.app https://binrus.org https://bdclick.app https://*.onramper.com https://www.youtube-nocookie.com https://www.youtube.com https://s.tradingview.com https://www.tradingview.com https://*.tradingview-widget.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://binodex.app",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/client"],
  // Type errors must not block a Railway deploy; run `npm run typecheck` locally / in CI instead.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  async redirects() {
    return [{ source: "/feed", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://binodex.app\" \"https://binrus.org\")" },
        ],
      },
    ];
  },
};

export default nextConfig;
