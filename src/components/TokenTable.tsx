"use client";

import type { ScoredToken } from "@/lib/types";
import Sparkline from "./Sparkline";
import Avatar from "./Avatar";
import { Pct, SignalMeter, FlagChip, TierBadge } from "./bits";
import { fmtPrice, fmtUsdCompact, fmtRatio } from "@/lib/format";
import { useLang } from "@/lib/i18n";

export type SortKey =
  | "signal"
  | "marketCap"
  | "volume"
  | "change24h"
  | "change7d"
  | "change1h"
  | "flowRatio"
  | "pulse";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

export default function TokenTable({
  tokens,
  sort,
  onSort,
  onSelect,
}: {
  tokens: ScoredToken[];
  sort: SortState;
  onSort: (k: SortKey) => void;
  onSelect: (t: ScoredToken) => void;
}) {
  const { t: tr } = useLang();
  const COLS: { key: SortKey | null; label: string; align: "l" | "r" }[] = [
    { key: null, label: tr.cols.token, align: "l" },
    { key: "change1h", label: "1h", align: "r" },
    { key: "change24h", label: "24h", align: "r" },
    { key: "change7d", label: "7d", align: "r" },
    { key: "volume", label: tr.cols.volume, align: "r" },
    { key: "marketCap", label: tr.cols.mktCap, align: "r" },
    { key: "flowRatio", label: tr.cols.flow, align: "r" },
    { key: null, label: "7d", align: "r" },
    { key: "signal", label: tr.cols.signal, align: "r" },
  ];
  return (
    <div className="panel overflow-x-auto scroll-thin">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong text-[11px] text-ink-dim">
            <th className="w-8 py-2.5 pl-4 text-right font-normal">#</th>
            {COLS.map((c, ci) => (
              <th
                key={ci}
                className={`py-2.5 font-normal ${
                  c.align === "r" ? "pr-4 text-right" : "pl-3 text-left"
                } ${c.key ? "cursor-pointer select-none hover:text-ink" : ""}`}
                onClick={() => c.key && onSort(c.key)}
              >
                {c.label}
                {c.key && sort.key === c.key && (
                  <span className="ml-0.5 text-amber">
                    {sort.dir === "desc" ? "▾" : "▴"}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tokens.map((t, i) => (
            <tr
              key={t.id}
              onClick={() => onSelect(t)}
              className="group cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-white/[0.025]"
            >
              <td className="num py-2.5 pl-4 text-right text-[11px] text-ink-faint">
                {i + 1}
              </td>
              <td className="py-2 pl-3">
                <div className="flex items-center gap-2.5">
                  <Avatar src={t.image} symbol={t.symbol} size={22} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] text-ink">
                        {t.name}
                      </span>
                      <TierBadge tier={t.tier} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="num text-[11px] text-ink-faint">
                        {t.symbol}
                      </span>
                      <span className="num text-[11px] text-ink-dim">
                        {fmtPrice(t.price)}
                      </span>
                      {t.flags.slice(0, 1).map((f) => (
                        <FlagChip key={f} flag={f} />
                      ))}
                    </div>
                  </div>
                </div>
              </td>
              <td className="pr-4 text-right">
                <Pct value={t.change1h} />
              </td>
              <td className="pr-4 text-right">
                <Pct value={t.change24h} />
              </td>
              <td className="pr-4 text-right">
                <Pct value={t.change7d} />
              </td>
              <td className="num pr-4 text-right text-[12px] text-ink-dim">
                {fmtUsdCompact(t.volume)}
              </td>
              <td className="num pr-4 text-right text-[12px] text-ink-dim">
                {fmtUsdCompact(t.marketCap)}
              </td>
              <td
                className={`num pr-4 text-right text-[12px] ${
                  t.flowRatio !== null && t.flowRatio >= 1
                    ? "text-amber"
                    : "text-ink-dim"
                }`}
              >
                {fmtRatio(t.flowRatio)}
              </td>
              <td className="py-2 pr-4">
                <div className="flex justify-end">
                  <Sparkline data={t.sparkline} width={84} height={26} />
                </div>
              </td>
              <td className="py-2 pr-4">
                <div className="flex justify-end">
                  <SignalMeter value={t.signal} />
                </div>
              </td>
            </tr>
          ))}
          {tokens.length === 0 && (
            <tr>
              <td
                colSpan={10}
                className="py-12 text-center text-[13px] text-ink-faint"
              >
                {tr.tableEmpty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
