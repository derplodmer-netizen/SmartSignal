"use client";

/**
 * Smart Signal UI kit (shadcn/ui-style primitives built on Tailwind + Framer Motion).
 */
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { createContext, forwardRef, useCallback, useContext, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// ── Button ──
type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
const variants: Record<Variant, string> = {
  primary: "btn-shine bg-gradient-to-b from-signal-400 to-signal-600 text-white hover:brightness-110 shadow-glow",
  secondary: "bg-ink-700 text-white hover:bg-ink-600",
  ghost: "text-muted hover:text-white hover:bg-white/5",
  danger: "bg-loss text-white hover:bg-loss-600",
  outline: "border border-white/10 text-white hover:border-signal/50 hover:bg-signal/5",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean }
>(function Button({ className, variant = "primary", size = "md", loading, disabled, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-signal/60 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-base",
        variants[variant],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

// ── Card ──
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-white/[0.06] bg-ink-850/80 shadow-card backdrop-blur", className)} {...props} />;
}

export function CardHeader({ title, action, subtitle }: { title: React.ReactNode; action?: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/[0.05] px-5 py-4">
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ── Badge ──
type Tone = "green" | "red" | "gray" | "yellow" | "blue";
const tones: Record<Tone, string> = {
  green: "bg-profit/10 text-profit border-profit/20",
  red: "bg-loss/10 text-loss border-loss/20",
  gray: "bg-white/5 text-muted border-white/10",
  yellow: "bg-amber-400/10 text-amber-300 border-amber-400/20",
  blue: "bg-sky-400/10 text-sky-300 border-sky-400/20",
};
export function Badge({ tone = "gray", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", tones[tone], className)}>{children}</span>;
}

// ── Inputs ──
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-xl border border-white/10 bg-ink-900 px-3 text-sm text-white placeholder:text-muted/60 focus:border-signal/60 focus:outline-none focus:ring-2 focus:ring-signal/20 aria-[invalid=true]:border-loss",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn("min-h-[80px] w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white placeholder:text-muted/60 focus:border-signal/60 focus:outline-none focus:ring-2 focus:ring-signal/20", className)}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn("h-10 w-full rounded-xl border border-white/10 bg-ink-900 px-3 text-sm text-white focus:border-signal/60 focus:outline-none focus:ring-2 focus:ring-signal/20", className)}
      {...props}
    >
      {children}
    </select>
  );
});

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
      {error ? <span className="text-xs text-loss">{error}</span> : hint ? <span className="text-xs text-muted/70">{hint}</span> : null}
    </label>
  );
}

export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50", checked ? "bg-signal" : "bg-ink-600")}
    >
      <motion.span layout className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", checked ? "right-0.5" : "left-0.5")} />
    </button>
  );
}

// ── Skeleton ──
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg bg-white/[0.04]", className)}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
    </div>
  );
}

// ── Modal ──
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="close" className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
            className={cn("relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-white/10 bg-ink-850 shadow-2xl", wide ? "max-w-3xl" : "max-w-md")}
          >
            <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
              <h3 className="font-semibold text-white">{title}</h3>
              <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-white/5 hover:text-white" aria-label="close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-4">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-white/5 px-5 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Toasts ──
type ToastItem = { id: number; tone: "success" | "error" | "info"; text: string };
const ToastCtx = createContext<(tone: ToastItem["tone"], text: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((tone: ToastItem["tone"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((cur) => [...cur.slice(-3), { id, tone, text }]);
    setTimeout(() => setItems((cur) => cur.filter((i) => i.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
        <AnimatePresence>
          {items.map((i) => (
            <motion.div
              key={i.id}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className={cn(
                "pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur",
                i.tone === "success" && "border-profit/30 bg-ink-850/95 text-profit",
                i.tone === "error" && "border-loss/30 bg-ink-850/95 text-loss",
                i.tone === "info" && "border-white/10 bg-ink-850/95 text-white",
              )}
            >
              {i.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}

// ── Stat tile ──
export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "green" | "red" }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={cn("mt-1.5 font-mono text-2xl font-semibold tabular-nums text-white", tone === "green" && "text-profit", tone === "red" && "text-loss")}>{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted/70">{hint}</div>}
    </Card>
  );
}

// ── Notice ──
export function Notice({ tone = "info", title, children, action }: { tone?: "info" | "warn" | "error" | "success"; title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        tone === "info" && "border-sky-400/20 bg-sky-400/5 text-sky-100",
        tone === "warn" && "border-amber-400/25 bg-amber-400/5 text-amber-100",
        tone === "error" && "border-loss/25 bg-loss/5 text-red-100",
        tone === "success" && "border-profit/25 bg-profit/5 text-emerald-100",
      )}
    >
      <div>
        {title && <div className="mb-0.5 font-semibold text-white">{title}</div>}
        <div className="opacity-90">{children}</div>
      </div>
      {action}
    </div>
  );
}

// ── Table ──
export function Table({ head, children, empty }: { head: React.ReactNode[]; children: React.ReactNode; empty?: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-white/5 text-[11px] uppercase tracking-wider text-muted">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">{children}</tbody>
      </table>
      {empty}
    </div>
  );
}

export function Td({ className, children }: { className?: string; children: React.ReactNode }) {
  return <td className={cn("whitespace-nowrap px-4 py-3 text-white/90", className)}>{children}</td>;
}

export function EmptyState({ text }: { text: string }) {
  return <div className="px-4 py-10 text-center text-sm text-muted">{text}</div>;
}
