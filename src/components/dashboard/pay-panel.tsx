"use client";

/**
 * Official Binodex payment form via @binopartner/pay-sdk/elements (Pay.Root + DepositForm).
 * The SDK fetches a one-time widget session from our backend (sessionEndpoint) — the user's
 * Binodex token never reaches the browser. `deposit.credited` is only a hint to ask the server.
 */
import * as Pay from "@binopartner/pay-sdk/elements";
import "@binopartner/pay-sdk/elements.css";

export default function PayPanel({ locale, label, onCredited }: { locale: string; label: string; onCredited: (paymentId: number) => void }) {
  return (
    <Pay.Root
      mode="deposit"
      sessionEndpoint="/api/payments/widget-session"
      locale={locale}
      fallback="iframe"
      defaultOpen={false}
      appearance={{ theme: "dark", skin: "black", variables: { "color-accent": "#3d7bff", "radius-md": "12px" } }}
      onEvent={(event: { type: string; paymentId?: number }) => {
        if (event.type === "deposit.credited" && typeof event.paymentId === "number") onCredited(event.paymentId);
      }}
    >
      <Pay.Trigger className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-signal px-6 font-semibold text-white shadow-glow transition hover:bg-signal-400">
        {label}
      </Pay.Trigger>
      <div className="mt-5">
        <Pay.DepositForm />
      </div>
    </Pay.Root>
  );
}
