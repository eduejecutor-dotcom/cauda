import { fmtPct } from "@/lib/format";
import type { Flag, TailTier } from "@/lib/scoring";

/** Coloured percentage change. */
export function Pct({
  value,
  digits = 1,
  className = "",
}: {
  value: number | null;
  digits?: number;
  className?: string;
}) {
  const color =
    value === null
      ? "text-ink-faint"
      : value > 0
        ? "text-up"
        : value < 0
          ? "text-down"
          : "text-ink-dim";
  return (
    <span className={`num ${color} ${className}`}>{fmtPct(value, digits)}</span>
  );
}

/** Horizontal 0..100 signal meter with amber fill. */
export function SignalMeter({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-1.5 w-14 overflow-hidden rounded-full bg-white/8">
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            width: `${v}%`,
            background:
              v >= 66
                ? "linear-gradient(90deg,var(--color-amber-deep),var(--color-amber))"
                : v >= 40
                  ? "var(--color-amber-deep)"
                  : "rgba(255,255,255,0.28)",
          }}
        />
      </div>
      <span className="num w-7 text-right text-[11px] text-ink-dim">
        {Math.round(v)}
      </span>
    </div>
  );
}

const FLAG_META: Record<Flag, { label: string; cls: string; tip: string }> = {
  "hot-flow": {
    label: "HOT FLOW",
    cls: "text-amber border-amber/30 bg-amber/10",
    tip: "24h volume rivals or exceeds market cap — a breakout, or churn. Look before you leap.",
  },
  thin: {
    label: "THIN",
    cls: "text-down border-down/30 bg-down/10",
    tip: "Very low absolute volume — illiquid and easy to move.",
  },
  fading: {
    label: "FADING",
    cls: "text-ink-dim border-line-strong bg-white/5",
    tip: "Down over 7d with weak turnover.",
  },
  waking: {
    label: "WAKING",
    cls: "text-up border-up/30 bg-up/10",
    tip: "Momentum building off a low base.",
  },
  "near-ath": {
    label: "NEAR ATH",
    cls: "text-violet border-violet/30 bg-violet/10",
    tip: "Trading within ~15% of its all-time high.",
  },
  "deep-discount": {
    label: "−85% ATH",
    cls: "text-ink-dim border-line-strong bg-white/5",
    tip: "More than 85% below its all-time high.",
  },
};

export function FlagChip({ flag }: { flag: Flag }) {
  const m = FLAG_META[flag];
  return (
    <span
      title={m.tip}
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[9.5px] font-medium tracking-wide ${m.cls}`}
    >
      {m.label}
    </span>
  );
}

const TIER_META: Record<TailTier, { label: string; cls: string }> = {
  major: { label: "MAJOR", cls: "text-ink-faint" },
  mid: { label: "MID", cls: "text-violet" },
  tail: { label: "TAIL", cls: "text-amber" },
  micro: { label: "MICRO", cls: "text-down" },
};

export function TierBadge({ tier }: { tier: TailTier }) {
  const m = TIER_META[tier];
  return (
    <span className={`num text-[10px] tracking-wider ${m.cls}`}>{m.label}</span>
  );
}
