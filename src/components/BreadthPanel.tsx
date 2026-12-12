import type { Breadth, ScoredToken } from "@/lib/types";
import { Pct } from "./bits";
import { fmtPct } from "@/lib/format";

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
  const upPct = Math.round(breadth.upShare24h * 100);
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[13px] font-medium text-ink">Tail breadth</h2>
        <span className="text-[11px] text-ink-faint">24h · {breadth.count} tokens</span>
      </div>

      {/* Advance / decline bar */}
      <div className="mb-1 flex h-2 overflow-hidden rounded-full bg-down/25">
        <div
          className="h-full bg-up"
          style={{ width: `${upPct}%` }}
          title={`${breadth.advancers24h} advancing`}
        />
      </div>
      <div className="mb-4 flex justify-between text-[11px]">
        <span className="num text-up">{breadth.advancers24h} up</span>
        <span className="num text-ink-dim">{upPct}% advancing</span>
        <span className="num text-down">{breadth.decliners24h} down</span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3">
        <Stat label="Median 24h" node={<Pct value={breadth.medianChange24h} />} />
        <Stat label="Median 7d" node={<Pct value={breadth.medianChange7d} />} />
        <Stat
          label="BTC 24h"
          node={<Pct value={btc?.change24h ?? null} />}
          hint="benchmark"
        />
        <Stat
          label="SOL 24h"
          node={<Pct value={sol?.change24h ?? null} />}
          hint="benchmark"
        />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
        {verdict(breadth, sol?.change24h ?? null)}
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

function verdict(b: Breadth, solChange: number | null): string {
  const up = b.upShare24h;
  const med = b.medianChange24h;
  let tone: string;
  if (up >= 0.6) tone = "Broad risk-on across the tail";
  else if (up >= 0.45) tone = "Mixed, leaning constructive";
  else if (up >= 0.3) tone = "Defensive — more red than green";
  else tone = "Risk-off; the tail is bleeding";

  const vsSol =
    solChange !== null
      ? med > solChange
        ? "the tail is outrunning SOL"
        : "SOL is leading the tail"
      : "";
  return `${tone}. Median move ${fmtPct(med)}${vsSol ? `, ${vsSol}` : ""}.`;
}
