"use client";

import { useEffect, useState } from "react";
import type { ScoredToken } from "@/lib/types";
import Sparkline from "./Sparkline";
import Avatar from "./Avatar";
import { Pct, FlagChip, TierBadge, SignalMeter } from "./bits";
import { fmtPrice, fmtUsdCompact, fmtRatio } from "@/lib/format";
import { readToken } from "@/lib/read";
import { useLang } from "@/lib/i18n";

type Range = "1" | "7" | "30" | "90";

export default function DetailDrawer({
  token,
  onClose,
}: {
  token: ScoredToken | null;
  onClose: () => void;
}) {
  const { t: tr, lang } = useLang();
  const [range, setRange] = useState<Range>("30");
  const [prices, setPrices] = useState<number[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setPrices(null);
    fetch(`/api/coin/${token.id}?days=${range}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d: { prices: [number, number][] }) => {
        if (active) setPrices(d.prices.map((p) => p[1]));
      })
      .catch(() => active && setPrices([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token, range]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (token) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [token, onClose]);

  if (!token) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line-strong bg-bg-raised shadow-2xl scroll-thin">
        <header className="flex items-center justify-between border-b border-line p-4">
          <div className="flex items-center gap-3">
            <Avatar src={token.image} symbol={token.symbol} size={32} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium">{token.name}</span>
                <span className="num text-xs text-ink-dim">{token.symbol}</span>
                <TierBadge tier={token.tier} />
              </div>
              <div className="num text-lg">{fmtPrice(token.price)}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded px-2 py-1 text-ink-dim transition hover:bg-white/5 hover:text-ink"
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex gap-1">
              {(["1", "7", "30", "90"] as Range[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`num rounded px-2 py-0.5 text-[11px] transition ${
                    range === r
                      ? "bg-amber/15 text-amber"
                      : "text-ink-dim hover:text-ink"
                  }`}
                >
                  {r === "1" ? "24h" : `${r}d`}
                </button>
              ))}
            </div>
            <Pct
              value={
                range === "1"
                  ? token.change24h
                  : range === "7"
                    ? token.change7d
                    : null
              }
            />
          </div>
          <div className="panel overflow-hidden p-2">
            {loading || prices === null ? (
              <div className="flex h-[120px] items-center justify-center text-[11px] text-ink-faint">
                {tr.drawer.loadingChart}
              </div>
            ) : prices.length > 1 ? (
              <Sparkline data={prices} width={400} height={120} fill />
            ) : (
              <div className="flex h-[120px] items-center justify-center text-[11px] text-ink-faint">
                {tr.drawer.noChart}
              </div>
            )}
          </div>
        </div>

        <div className="px-4">
          <div className="mb-3 flex items-center justify-between rounded-lg border border-line bg-bg-sunken px-3 py-2.5">
            <span className="text-[12px] text-ink-dim">{tr.drawer.signal}</span>
            <SignalMeter value={token.signal} />
          </div>
          <div className="mb-3 rounded-lg border border-line bg-bg-sunken p-3">
            <div className="mb-1 flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-amber">
                {tr.drawer.readTitle}
              </span>
              <span className="text-[10px] text-ink-faint">
                {tr.drawer.readNote}
              </span>
            </div>
            <p className="text-[11.5px] leading-relaxed text-ink-dim">
              {readToken(token, lang)}
            </p>
          </div>
        </div>

        {token.flags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
            {token.flags.map((f) => (
              <FlagChip key={f} flag={f} />
            ))}
          </div>
        )}

        <dl className="grid grid-cols-2 gap-px bg-line px-4 pb-4 [&>div]:bg-bg-raised [&>div]:p-3">
          <Row label={tr.drawer.rows.marketCap} value={fmtUsdCompact(token.marketCap)} />
          <Row label={tr.drawer.rows.volume24h} value={fmtUsdCompact(token.volume)} />
          <Row label={tr.drawer.rows.flow} value={fmtRatio(token.flowRatio)} />
          <Row label={tr.drawer.rows.fdvMcap} value={fmtRatio(token.fdvMcap)} />
          <Row label={tr.drawer.rows.rank} value={token.rank ? `#${token.rank}` : "—"} />
          <Row label={tr.drawer.rows.pulse} value={<Pct value={token.pulse} />} />
          <Row label={tr.drawer.rows.h1} value={<Pct value={token.change1h} />} />
          <Row label={tr.drawer.rows.d7} value={<Pct value={token.change7d} />} />
          <Row label={tr.drawer.rows.fromAth} value={<Pct value={token.athChange} />} />
          <Row label={tr.drawer.rows.fromAtl} value={<Pct value={token.atlChange} />} />
        </dl>

        <footer className="mt-auto border-t border-line p-4">
          <a
            href={`https://www.coingecko.com/en/coins/${token.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12px] text-amber hover:underline"
          >
            {tr.drawer.viewOn(token.symbol)}
          </a>
          <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
            {tr.drawer.disclaimer}
          </p>
        </footer>
      </aside>
    </div>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-[10.5px] text-ink-faint">{label}</dt>
      <dd className="num mt-0.5 text-[13px] text-ink">{value}</dd>
    </div>
  );
}
