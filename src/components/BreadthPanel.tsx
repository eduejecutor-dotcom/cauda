"use client";

import type { Breadth, ScoredToken } from "@/lib/types";
import { Pct } from "./bits";
import { useLang } from "@/lib/i18n";
import { readBreadth } from "@/lib/read";

/**
 * "From Bitcoin to the long tail" — shows how broadly the Solana tail is
 * moving and sets it against BTC and SOL so the breadth has a reference.
 */
export default function BreadthPanel({
  breadth,
  btc,
  sol,
}: {
  breadth: Breadth;
  btc?: ScoredToken;
  sol?: ScoredToken;
}) {
  const { t, lang } = useLang();
  const upPct = Math.round(breadth.upShare24h * 100);
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[13px] font-medium text-ink">{t.breadth.title}</h2>
        <span className="text-[11px] text-ink-faint">{t.breadth.header(breadth.count)}</span>
      </div>

      {/* Advance / decline bar */}
      <div className="mb-1 flex h-2 overflow-hidden rounded-full bg-down/25">
        <div
          className="h-full bg-up"
          style={{ width: `${upPct}%` }}
        />
      </div>
      <div className="mb-4 flex justify-between text-[11px]">
        <span className="num text-up">{t.breadth.up(breadth.advancers24h)}</span>
        <span className="num text-ink-dim">{t.breadth.advancing(upPct)}</span>
        <span className="num text-down">{t.breadth.down(breadth.decliners24h)}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3">
        <Stat label={t.breadth.median24h} node={<Pct value={breadth.medianChange24h} />} />
        <Stat label={t.breadth.median7d} node={<Pct value={breadth.medianChange7d} />} />
        <Stat
          label={t.breadth.btc24h}
          node={<Pct value={btc?.change24h ?? null} />}
          hint={t.breadth.benchmark}
        />
        <Stat
          label={t.breadth.sol24h}
          node={<Pct value={sol?.change24h ?? null} />}
          hint={t.breadth.benchmark}
        />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
        {readBreadth(
          breadth.upShare24h,
          breadth.medianChange24h,
          sol?.change24h ?? null,
          lang,
        )}
      </p>
    </div>
  );
}

function Stat({
  label,
  node,
  hint,
}: {
  label: string;
  node: React.ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] text-ink-dim">{label}</span>
        {hint && <span className="text-[9px] text-ink-faint">{hint}</span>}
      </div>
      <div className="mt-0.5 text-sm">{node}</div>
    </div>
  );
}

