import type { Config } from "tailwindcss";

/**
 * Smart Signal design tokens — "signal in the dark":
 * true black, glossy electric blue for the brand, green/red reserved for profit/loss.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.25rem", screens: { "2xl": "1240px" } },
    extend: {
      colors: {
        ink: {
          950: "#000000",
          900: "#04060c",
          850: "#070b16",
          800: "#0b1120",
          700: "#121a2e",
          600: "#1c2742",
          500: "#2a3757",
        },
        navy: { 900: "#050b1d", 800: "#0a1633", 700: "#10224d" },
        signal: {
          DEFAULT: "#2f6bff",
          50: "#eef3ff",
          200: "#b9cdff",
          300: "#7fa6ff",
          400: "#4d82ff",
          500: "#2f6bff",
          600: "#1c4fe0",
          700: "#1539a8",
        },
        profit: { DEFAULT: "#22e39a", 500: "#22e39a", 600: "#14b97a" },
        loss: { DEFAULT: "#ff4d6a", 500: "#ff4d6a", 600: "#e03553" },
        muted: "#8a94ab",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Manrope", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Unbounded", "var(--font-sans)", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(77,130,255,.35), 0 12px 40px -10px rgba(47,107,255,.65)",
        "glow-lg": "0 0 80px -10px rgba(47,107,255,.6)",
        card: "0 1px 0 0 rgba(255,255,255,.05) inset, 0 24px 48px -28px rgba(0,0,0,.9)",
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".35" } },
        float: { "0%,100%": { transform: "translate3d(0,0,0) rotate(var(--r,0deg))" }, "50%": { transform: "translate3d(0,-14px,0) rotate(calc(var(--r,0deg) + 6deg))" } },
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        marqueeRev: { from: { transform: "translateX(-50%)" }, to: { transform: "translateX(0)" } },
        sweep: { "0%": { transform: "translateX(-120%) skewX(-20deg)" }, "60%,100%": { transform: "translateX(220%) skewX(-20deg)" } },
        radar: { to: { transform: "rotate(360deg)" } },
        ping2: { "0%": { transform: "scale(.6)", opacity: ".7" }, "100%": { transform: "scale(2.2)", opacity: "0" } },
        shine: { "0%": { backgroundPosition: "200% 50%" }, "100%": { backgroundPosition: "-200% 50%" } },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
        "pulse-dot": "pulseDot 1.6s ease-in-out infinite",
        float: "float 7s ease-in-out infinite",
        "float-slow": "float 10s ease-in-out infinite",
        marquee: "marquee 38s linear infinite",
        "marquee-rev": "marqueeRev 42s linear infinite",
        sweep: "sweep 3.6s ease-in-out infinite",
        radar: "radar 6s linear infinite",
        ping2: "ping2 2.4s cubic-bezier(0,0,.2,1) infinite",
        shine: "shine 6s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
