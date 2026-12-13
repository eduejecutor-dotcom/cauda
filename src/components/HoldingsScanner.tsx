"use client";

import { useState } from "react";
import type { ScoredToken } from "@/lib/types";
import Avatar from "./Avatar";
import { SignalMeter, Pct } from "./bits";
import { fmtUsdCompact } from "@/lib/format";
import { readHoldings } from "@/lib/read";

interface WalletHolding {
  token: ScoredToken;
  amount: number;
  valueUsd: number | null;
}
interface WalletResp {
  address: string;
  count: number;
  totalValueUsd: number;
  holdings: WalletHolding[];
  untracked: number;
  error?: string;
}

export default function HoldingsScanner({
  onSelect,
}: {
  onSelect: (t: ScoredToken) => void;
}) {
  const [addr, setAddr] = useState("");
  const [data, setData] = useState<WalletResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function scan() {
    const a = addr.trim();
    if (!a) return;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const res = await fetch(`/api/wallet/${encodeURIComponent(a)}`);
      const json: WalletResp = await res.json();
      if (!res.ok) throw new Error(json.error || "Scan failed");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel mt-4 p-4">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[13px] font-medium text-ink">Score my bags</h3>
        <span className="text-[10px] text-ink-faint">read-only</span>
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-ink-faint">
        Paste a Solana address. We read its SPL balances on-chain and score the
        tracked tail tokens it holds. Nothing is signed or sent.
      </p>

      <div className="flex gap-1.5">
        <input
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && scan()}
          placeholder="Solana wallet address"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-line bg-bg-sunken px-2.5 py-1.5 text-[12px] text-ink outline-none placeholder:text-ink-faint focus:border-amber/40"
        />
        <button
          onClick={scan}
          disabled={loading}
          className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-1.5 text-[12px] text-amber transition hover:bg-amber/20 disabled:opacity-50"
        >
          {loading ? "…" : "Scan"}
        </button>
      </div>

      {error && (
        <p className="mt-3 text-[11px] text-down">{error}</p>
      )}

      {data && (
        <div className="mt-3">
          {data.count === 0 ? (
            <p className="text-[11px] text-ink-faint">
              No tracked Solana-tail tokens in this wallet
              {data.untracked > 0
                ? ` (${data.untracked} other token${data.untracked > 1 ? "s" : ""} not in scope).`
                : "."}
            </p>
          ) : (
            <>
              <div className="mb-2 flex items-baseline justify-between border-b border-line pb-2">
                <span className="text-[11px] text-ink-dim">
                  {data.count} tracked · {data.untracked} other
                </span>
                <span className="num text-[13px] text-ink">
                  {fmtUsdCompact(data.totalValueUsd)}
                </span>
              </div>
              <ul className="space-y-1.5">
                {data.holdings.map((h) => (
                  <li key={h.token.id}>
                    <button
                      onClick={() => onSelect(h.token)}
                      className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left transition hover:bg-white/[0.03]"
                    >
                      <Avatar src={h.token.image} symbol={h.token.symbol} size={18} />
                      <span className="num w-12 shrink-0 truncate text-[12px] text-ink">
                        {h.token.symbol}
                      </span>
                      <span className="num w-16 shrink-0 text-right text-[11px] text-ink-dim">
                        {fmtUsdCompact(h.valueUsd)}
                      </span>
                      <span className="w-10 shrink-0 text-right">
                        <Pct value={h.token.change24h} />
                      </span>
                      <span className="ml-auto">
                        <SignalMeter value={h.token.signal} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {(() => {
                const read = readHoldings(
                  data.holdings,
                  data.totalValueUsd,
                  data.untracked,
                );
                if (read.lines.length === 0) return null;
                return (
                  <div className="mt-3 rounded-lg border border-line bg-bg-sunken p-3">
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-amber">
                        The read
                      </span>
                      <span className="text-[10px] text-ink-faint">
                        · a data point, not a call
                      </span>
                    </div>
                    <ul className="space-y-1">
                      {read.lines.map((line, i) => (
                        <li
                          key={i}
                          className="flex gap-1.5 text-[11px] leading-relaxed text-ink-dim"
                        >
                          <span className="text-ink-faint">—</span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
                      A plain-language summary of the public data on these
                      tokens. Describes their current state only — not financial
                      advice or a suggestion to act.
                    </p>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}
    </div>
  );
}
