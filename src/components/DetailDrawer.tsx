"use client";

import { useEffect, useState } from "react";
import type { ScoredToken } from "@/lib/types";
import Sparkline from "./Sparkline";
import Avatar from "./Avatar";
import { Pct, FlagChip, TierBadge, SignalMeter } from "./bits";
import { fmtPrice, fmtUsdCompact, fmtRatio } from "@/lib/format";
import { readToken, chainVerdict, type ChainRisk } from "@/lib/read";
import { useLang, type Dict } from "@/lib/i18n";

type Range = "1" | "7" | "30" | "90";

interface ChainResp {
  mint?: string;
  token2022?: boolean;
  mintAuthorityRenounced?: boolean;
  freezeAuthorityNone?: boolean;
  topHolderPct?: number | null;
  top10Pct?: number | null;
  error?: string;
}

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
  const [chain, setChain] = useState<ChainResp | null>(null);
  const [chainLoading, setChainLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setChainLoading(true);
    setChain(null);
    fetch(`/api/chain/${token.id}`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active) setChain(ok ? d : { error: d.error || "unavailable" });
      })
      .catch(() => active && setChain({ error: "unavailable" }))
      .finally(() => active && setChainLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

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
              <div className="mt-0.5 flex items-center gap-2">
                <span className="num text-lg">{fmtPrice(token.price)}</span>
                {chain?.mint && <CopyMint mint={chain.mint} lang={lang} />}
              </div>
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
          <ChainPanel
            chain={chain}
            loading={chainLoading}
            t={tr}
            token={token}
            lang={lang}
          />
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

function CopyMint({ mint, lang }: { mint: string; lang: "en" | "es" }) {
  const [copied, setCopied] = useState(false);
  const short = mint.length > 12 ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : mint;
  const label = lang === "es" ? "Contrato" : "Contract";
  const done = lang === "es" ? "¡Copiado!" : "Copied!";
  async function copy() {
    try {
      await navigator.clipboard.writeText(mint);
      setCopied(true);
      setTimeout(() => setCopied(false), 1300);
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <button
      onClick={copy}
      title={mint}
      aria-label={`${label}: ${mint}`}
      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-bg-sunken px-2 py-0.5 text-[10.5px] text-ink-dim transition hover:border-amber/40 hover:text-amber"
    >
      <span className="text-ink-faint">{label}</span>
      <span className="num">{copied ? done : short}</span>
      {copied ? (
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      ) : (
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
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

function pct0(n: number | null | undefined): string {
  return n === null || n === undefined || !Number.isFinite(n)
    ? "—"
    : Math.round(n * 100) + "%";
}

function ChainRow({
  label,
  good,
  text,
}: {
  label: string;
  good: boolean;
  text: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-ink-faint">{label}</span>
      <span
        className={`flex items-center gap-1.5 text-[11px] ${good ? "text-up" : "text-amber"}`}
      >
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${good ? "bg-up" : "bg-amber"}`}
        />
        {text}
      </span>
    </div>
  );
}

function ChainPanel({
  chain,
  loading,
  t,
  token,
  lang,
}: {
  chain: ChainResp | null;
  loading: boolean;
  t: Dict;
  token: ScoredToken;
  lang: "en" | "es";
}) {
  const ready =
    chain &&
    !chain.error &&
    chain.mintAuthorityRenounced !== undefined &&
    chain.freezeAuthorityNone !== undefined;
  const verdict = ready
    ? chainVerdict(
        !!chain.mintAuthorityRenounced,
        !!chain.freezeAuthorityNone,
        chain.top10Pct,
        token.marketCap,
        token.name,
      )
    : { level: "ok" as ChainRisk, bridged: false, reason: "clean" as const };
  const level = verdict.level;
  const bridged = verdict.bridged;
  const reason = verdict.reason;
  return (
    <div className="mb-3 rounded-lg border border-line bg-bg-sunken p-3">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-amber">
          {t.chain.title}
        </span>
        <span className="text-[10px] text-ink-faint">{t.chain.note}</span>
      </div>
      {loading || !chain ? (
        <p className="text-[11px] text-ink-faint">{t.chain.loading}</p>
      ) : !ready ? (
        <p className="text-[11px] text-ink-faint">{t.chain.unavailable}</p>
      ) : (
        <>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <RiskFlag level={level} bridged={bridged} t={t} />
            <ShareX
              token={token}
              level={level}
              bridged={bridged}
              t={t}
              lang={lang}
            />
          </div>
          <div className="space-y-1.5">
            <ChainRow
              label={t.chain.mintAuth}
              good={!!chain.mintAuthorityRenounced}
              text={
                chain.mintAuthorityRenounced ? t.chain.renounced : t.chain.mintOpen
              }
            />
            <ChainRow
              label={t.chain.freezeAuth}
              good={!!chain.freezeAuthorityNone}
              text={
                chain.freezeAuthorityNone
                  ? t.chain.freezeNone
                  : t.chain.freezePresent
              }
            />
          </div>
          {chain.top10Pct !== null && chain.top10Pct !== undefined && (
            <div className="mt-2 border-t border-line pt-2">
              <div className="flex justify-between text-[11px] text-ink-dim">
                <span className="text-ink-faint">{t.chain.topHolder}</span>
                <span className="num">{pct0(chain.topHolderPct)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-ink-dim">
                <span className="text-ink-faint">{t.chain.top10}</span>
                <span className="num">{pct0(chain.top10Pct)}</span>
              </div>
              <p className="mt-1 text-[9.5px] text-ink-faint">
                {t.chain.poolsNote}
              </p>
            </div>
          )}
          <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
            {reason === "bridged"
              ? t.chain.bridgedText
              : reason === "authority"
                ? t.chain.authorityText
                : reason === "concentration"
                  ? t.chain.cautionText
                  : t.chain.okText}
          </p>
        </>
      )}
    </div>
  );
}

function RiskFlag({
  level,
  bridged,
  t,
}: {
  level: ChainRisk;
  bridged: boolean;
  t: Dict;
}) {
  const meta: Record<ChainRisk, { emoji: string; label: string; cls: string }> = {
    ok: {
      emoji: "🟢",
      label: t.chain.flagOk,
      cls: "border-up/40 bg-up/10 text-up",
    },
    caution: {
      emoji: "🟠",
      label: t.chain.flagCaution,
      cls: "border-amber/40 bg-amber/10 text-amber",
    },
  };
  const m = meta[level];
  const label = bridged ? t.chain.flagBridged : m.label;
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${m.cls}`}
    >
      <span className="text-[12px] leading-none">{m.emoji}</span>
      {label}
    </div>
  );
}

function ShareX({
  token,
  level,
  bridged,
  t,
  lang,
}: {
  token: ScoredToken;
  level: ChainRisk;
  bridged: boolean;
  t: Dict;
  lang: "en" | "es";
}) {
  const emoji = { ok: "🟢", caution: "🟠" }[level];
  const label = bridged
    ? t.chain.flagBridged
    : {
        ok: t.chain.flagOk,
        caution: t.chain.flagCaution,
      }[level];
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://cauda-plum.vercel.app";
  const link = `${origin}/token/${encodeURIComponent(token.id)}`;
  const text = t.drawer.shareText(
    token.symbol,
    Math.round(token.signal),
    ` · ${emoji} ${label}`,
  );
  const href = `https://x.com/intent/tweet?text=${encodeURIComponent(
    text,
  )}&url=${encodeURIComponent(link)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-amber/50 bg-amber/15 px-3 py-1.5 text-[11.5px] font-medium text-amber shadow-[0_0_14px_-4px_var(--color-amber)] transition hover:bg-amber/25"
      aria-label={t.drawer.shareOnX}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
      {t.drawer.shareOnX}
    </a>
  );
}
