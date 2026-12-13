"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  MarketsResponse,
  GlobalResponse,
  ScoredToken,
} from "@/lib/types";
import type { TailTier } from "@/lib/scoring";
import TokenTable, { type SortKey, type SortState } from "./TokenTable";
import BreadthPanel from "./BreadthPanel";
import DetailDrawer from "./DetailDrawer";
import HoldingsScanner from "./HoldingsScanner";
import { fmtUsdCompact, fmtPct, timeAgo } from "@/lib/format";
import { Pct } from "./bits";
import { LanguageProvider, useLang, LangToggle } from "@/lib/i18n";

type Quick = "all" | "high-signal" | "hot-flow" | "waking" | "near-ath";

const QUICKS: { id: Quick; key: "all" | "highSignal" | "hotFlow" | "waking" | "nearAth" }[] = [
  { id: "all", key: "all" },
  { id: "high-signal", key: "highSignal" },
  { id: "hot-flow", key: "hotFlow" },
  { id: "waking", key: "waking" },
  { id: "near-ath", key: "nearAth" },
];

const TIERS: TailTier[] = ["mid", "tail", "micro", "major"];
const TIER_KEY: Record<TailTier, "majors" | "mid" | "tail" | "micro"> = {
  major: "majors",
  mid: "mid",
  tail: "tail",
  micro: "micro",
};

export default function Terminal({
  initialTokenId,
}: {
  initialTokenId?: string;
} = {}) {
  const [data, setData] = useState<MarketsResponse | null>(null);
  const [glob, setGlob] = useState<GlobalResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ScoredToken | null>(null);

  const [search, setSearch] = useState("");
  const [quick, setQuick] = useState<Quick>("all");
  const [tiers, setTiers] = useState<Set<TailTier>>(
    new Set(["mid", "tail", "micro"]),
  );
  const [sort, setSort] = useState<SortState>({ key: "signal", dir: "desc" });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/markets");
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b.error || `Market feed error (${res.status})`);
      }
      const json: MarketsResponse = await res.json();
      setData(json);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    load();
    fetch("/api/global")
      .then((r) => (r.ok ? r.json() : null))
      .then((g) => g && setGlob(g))
      .catch(() => {});
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  // Capture the shared ?token=<id> from the URL at first render, before any
  // effect can rewrite the query string.
  const [initialToken] = useState(
    () =>
      initialTokenId ??
      (typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("token")
        : null),
  );

  // Open that token once the market data has loaded.
  const openedFromUrl = useRef(false);
  useEffect(() => {
    if (!data || openedFromUrl.current || !initialToken) return;
    const tok = [...data.tokens, ...data.majors].find(
      (t) => t.id === initialToken,
    );
    if (tok) setSelected(tok);
    openedFromUrl.current = true;
  }, [data, initialToken]);

  // Keep the URL in sync with the open token, so it's always shareable.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selected) url.searchParams.set("token", selected.id);
    else url.searchParams.delete("token");
    window.history.replaceState(null, "", url.toString());
  }, [selected]);

  const onSort = useCallback((key: SortKey) => {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "desc" ? "asc" : "desc" }
        : { key, dir: "desc" },
    );
  }, []);

  const toggleTier = useCallback((t: TailTier) => {
    setTiers((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next.size ? next : prev; // never empty
    });
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    let out = data.tokens.filter((t) => tiers.has(t.tier));

    if (quick === "high-signal") out = out.filter((t) => t.signal >= 55);
    else if (quick === "hot-flow") out = out.filter((t) => t.flags.includes("hot-flow"));
    else if (quick === "waking") out = out.filter((t) => t.flags.includes("waking"));
    else if (quick === "near-ath") out = out.filter((t) => t.flags.includes("near-ath"));

    const q = search.trim().toLowerCase();
    if (q) {
      out = out.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.symbol.toLowerCase().includes(q),
      );
    }

    const dir = sort.dir === "desc" ? -1 : 1;
    out = [...out].sort((a, b) => {
      const av = a[sort.key] ?? -Infinity;
      const bv = b[sort.key] ?? -Infinity;
      if (av === bv) return (b.signal ?? 0) - (a.signal ?? 0);
      return av < bv ? -dir : dir;
    });
    return out;
  }, [data, tiers, quick, search, sort]);

  const btc = data?.majors.find((m) => m.id === "bitcoin");
  const sol = data?.majors.find((m) => m.id === "solana");

  return (
    <LanguageProvider>
    <div className="mx-auto max-w-[1180px] px-4 pb-20 sm:px-6">
      <Header
        updatedAt={data?.updatedAt}
        tier={data?.tier}
        count={data?.count}
      />

      <StatRow glob={glob} sol={sol} tokenCount={data?.count ?? null} />

      {error && <ErrorBar message={error} />}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="order-2 lg:order-1">
          <Controls
            search={search}
            setSearch={setSearch}
            quick={quick}
            setQuick={setQuick}
            tiers={tiers}
            toggleTier={toggleTier}
            shown={rows.length}
          />
          {!data && !error ? (
            <TableSkeleton />
          ) : (
            <TokenTable
              tokens={rows}
              sort={sort}
              onSort={onSort}
              onSelect={setSelected}
            />
          )}
        </div>

        <div className="order-1 lg:order-2">
          {data && (
            <BreadthPanel breadth={data.breadth} btc={btc} sol={sol} />
          )}
          <HoldingsScanner onSelect={setSelected} />
          <Legend />
        </div>
      </div>

      <DetailDrawer token={selected} onClose={() => setSelected(null)} />

      <Footer tier={data?.tier} />
    </div>
    </LanguageProvider>
  );
}

function ErrorBar({ message }: { message: string }) {
  const { t } = useLang();
  return (
    <div className="mb-4 rounded-lg border border-down/30 bg-down/10 px-4 py-3 text-[13px] text-down">
      {message}. {t.retrying}
    </div>
  );
}

function Header({
  updatedAt,
  tier,
  count,
}: {
  updatedAt?: string;
  tier?: string;
  count?: number;
}) {
  const { t } = useLang();
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 py-6">
      <div>
        <div className="flex items-center gap-2.5">
          <Wordmark />
        </div>
        <p className="mt-1.5 text-[13px] text-ink-dim">{t.tagline}</p>
      </div>
      <div className="flex items-center gap-3 text-[11px]">
        <LangToggle />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-ink-dim">
          <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-up" />
          {t.live}
        </span>
        {count !== undefined && (
          <span className="num text-ink-faint">
            {count} {t.tokensLabel}
          </span>
        )}
        {updatedAt && (
          <span className="num text-ink-faint">· {timeAgo(updatedAt)}</span>
        )}
        {tier && (
          <span className="num rounded-full border border-amber/25 bg-amber/10 px-2 py-0.5 text-amber">
            CoinGecko {tier}
          </span>
        )}
      </div>
    </header>
  );
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width="38"
        height="33"
        viewBox="0 0 112 96"
        fill="none"
        aria-label="Cauda"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id="caudaTail"
            x1="0"
            y1="0"
            x2="112"
            y2="0"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="var(--color-amber)" />
            <stop offset="1" stopColor="var(--color-amber)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M6 78 C 16 78 20 20 32 20 C 44 20 46 62 60 70 C 74 78 90 74 106 74"
          stroke="url(#caudaTail)"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="32" cy="20" r="8" fill="var(--color-amber)" />
      </svg>
      <span className="text-2xl font-semibold tracking-tight text-ink">
        Cauda
      </span>
    </div>
  );
}

function StatRow({
  glob,
  sol,
  tokenCount,
}: {
  glob: GlobalResponse | null;
  sol?: ScoredToken;
  tokenCount: number | null;
}) {
  const { t } = useLang();
  return (
    <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4 [&>div]:bg-panel [&>div]:px-4 [&>div]:py-3">
      <Cell
        label={t.stat.cryptoCap}
        main={glob ? fmtUsdCompact(glob.totalMarketCap) : "—"}
        sub={glob ? <Pct value={glob.marketCapChange24h} /> : null}
      />
      <Cell
        label={t.stat.solDominance}
        main={glob?.solDominance != null ? fmtPct(glob.solDominance, 2) : "—"}
        sub={<span className="text-[11px] text-ink-faint">{t.stat.ofTotalCap}</span>}
      />
      <Cell
        label={t.stat.sol24h}
        main={<Pct value={sol?.change24h ?? null} />}
        sub={<span className="text-[11px] text-ink-faint">{t.stat.benchmark}</span>}
        mono
      />
      <Cell
        label={t.stat.tailTracked}
        main={tokenCount != null ? String(tokenCount) : "—"}
        sub={<span className="text-[11px] text-ink-faint">{t.stat.solanaTokens}</span>}
        mono
      />
    </div>
  );
}

function Cell({
  label,
  main,
  sub,
  mono,
}: {
  label: string;
  main: React.ReactNode;
  sub: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className={`mt-1 text-lg ${mono ? "num" : "num"} text-ink`}>
        {main}
      </div>
      <div className="mt-0.5">{sub}</div>
    </div>
  );
}

function Controls({
  search,
  setSearch,
  quick,
  setQuick,
  tiers,
  toggleTier,
  shown,
}: {
  search: string;
  setSearch: (s: string) => void;
  quick: Quick;
  setQuick: (q: Quick) => void;
  tiers: Set<TailTier>;
  toggleTier: (t: TailTier) => void;
  shown: number;
}) {
  const { t } = useLang();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="flex gap-1 rounded-lg border border-line bg-panel p-0.5">
        {QUICKS.map((qk) => (
          <button
            key={qk.id}
            onClick={() => setQuick(qk.id)}
            className={`rounded-md px-2.5 py-1 text-[12px] transition ${
              quick === qk.id
                ? "bg-amber/15 text-amber"
                : "text-ink-dim hover:text-ink"
            }`}
          >
            {t.quick[qk.key]}
          </button>
        ))}
      </div>

      <div className="flex gap-1">
        {TIERS.map((tr) => (
          <button
            key={tr}
            onClick={() => toggleTier(tr)}
            className={`num rounded-md border px-2 py-1 text-[11px] transition ${
              tiers.has(tr)
                ? "border-line-strong bg-white/5 text-ink"
                : "border-line text-ink-faint hover:text-ink-dim"
            }`}
          >
            {t.tier[TIER_KEY[tr]]}
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className="num hidden text-[11px] text-ink-faint sm:inline">
          {t.shown(shown)}
        </span>
        <div className="relative">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-amber"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-48 rounded-lg border border-amber/40 bg-amber/[0.06] py-1.5 pl-8 pr-3 text-[13px] text-ink outline-none transition placeholder:text-ink-dim focus:border-amber/80 focus:bg-amber/10 focus:ring-2 focus:ring-amber/25"
          />
        </div>
      </div>
    </div>
  );
}

function Legend() {
  const { t } = useLang();
  return (
    <div className="panel mt-4 p-4 text-[11px] leading-relaxed text-ink-dim">
      <h3 className="mb-2 text-[12px] font-medium text-ink">{t.legend.title}</h3>
      <ul className="space-y-1.5">
        <li>{t.legend.signal}</li>
        <li>{t.legend.flow}</li>
        <li>{t.legend.tiers}</li>
      </ul>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="panel p-4">
      <div className="space-y-3">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="h-9 animate-pulse rounded bg-white/[0.03]"
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

function Footer({ tier }: { tier?: string }) {
  const { t } = useLang();
  return (
    <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-[11px] text-ink-faint">
      <span>
        {t.footer.dataPrefix}{" "}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          className="text-ink-dim hover:text-amber"
        >
          CoinGecko API
        </a>
        {" · "}
        {t.footer.tierSuffix(tier ?? "public")}
      </span>
      <span>{t.footer.nfa}</span>
    </footer>
  );
}
