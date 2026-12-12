/**
 * Cauda's long-tail scoring engine.
 *
 * Takes raw CoinGecko market rows for the Solana ecosystem and derives the
 * signals the dashboard is built around. The goal is to surface the "long
 * tail" — the small- and mid-cap tokens below the majors — and score which
 * of them are worth a look, while flagging the ones that are just thin or
 * churning.
 *
 * Everything here is deterministic math on public CoinGecko fields. No
 * price prediction, no advice — just structure over the raw data.
 */

import type { RawMarket } from "./coingecko";

export interface ScoredToken {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price: number | null;
  marketCap: number | null;
  rank: number | null;
  fdv: number | null;
  volume: number | null;
  change1h: number | null;
  change24h: number | null;
  change7d: number | null;
  circulating: number | null;
  totalSupply: number | null;
  athChange: number | null;
  atlChange: number | null;
  sparkline: number[];

  // Derived
  flowRatio: number | null; // 24h volume / market cap
  fdvMcap: number | null; // fdv / market cap (dilution overhang)
  pulse: number; // -100..100 momentum blend
  signal: number; // 0..100 composite "worth a look" score
  tier: TailTier;
  flags: Flag[];
}

export type TailTier = "major" | "mid" | "tail" | "micro";

export type Flag =
  | "hot-flow" // volume rivals/exceeds market cap — breakout or churn
  | "thin" // tiny absolute volume — illiquid, handle with care
  | "fading" // down on 7d with weak flow
  | "waking" // positive momentum building off a low base
  | "near-ath" // within reach of all-time high
  | "deep-discount"; // far above all-time low? no — far below ATH / near ATL

function pct(n: number | null | undefined): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** Clamp to [-100, 100]. */
function clamp100(n: number): number {
  return Math.max(-100, Math.min(100, n));
}

/** Tier a token by market cap. Majors are excluded from the "tail" views. */
function tierOf(marketCap: number | null, rank: number | null): TailTier {
  const mc = marketCap ?? 0;
  if ((rank !== null && rank <= 25) || mc >= 2_000_000_000) return "major";
  if (mc >= 150_000_000) return "mid";
  if (mc >= 10_000_000) return "tail";
  return "micro";
}

/**
 * Momentum "pulse": a blend of 1h / 24h / 7d change, weighted toward the
 * recent while still respecting the week's trend. Returns -100..100.
 */
function pulseOf(
  c1h: number | null,
  c24h: number | null,
  c7d: number | null,
): number {
  const a = c1h ?? 0;
  const b = c24h ?? 0;
  const c = c7d ?? 0;
  // 24h carries the most weight; 1h adds immediacy; 7d adds trend context.
  const raw = 0.25 * a + 0.5 * b + 0.25 * (c / 2);
  return clamp100(raw);
}

/**
 * Composite long-tail signal, 0..100. Rewards constructive momentum and
 * healthy attention (flow), penalises illiquidity and pure churn. This is a
 * discovery aid, not a rating of quality.
 */
function signalOf(params: {
  pulse: number;
  flowRatio: number | null;
  volume: number | null;
  change7d: number | null;
  tier: TailTier;
}): number {
  const { pulse, flowRatio, volume, change7d, tier } = params;

  // Momentum component: map pulse (-100..100) into 0..55.
  const momentum = ((pulse + 100) / 200) * 55;

  // Flow component: healthy turnover is good, but extreme flow (>1.2x mcap)
  // reads as churn and gets capped/penalised. Peak reward near ~0.3–0.6.
  let flow = 0;
  if (flowRatio !== null) {
    if (flowRatio <= 0.6) flow = (flowRatio / 0.6) * 30;
    else if (flowRatio <= 1.2) flow = 30 - ((flowRatio - 0.6) / 0.6) * 10;
    else flow = Math.max(0, 20 - (flowRatio - 1.2) * 8);
  }

  // Liquidity gate: punish genuinely thin books so they don't top the board.
  let liq = 15;
  const v = volume ?? 0;
  if (v < 20_000) liq = 0;
  else if (v < 100_000) liq = 6;
  else if (v < 500_000) liq = 11;

  // Small trend nudge so a token quietly recovering scores above a dead one.
  const trend = change7d !== null ? clamp100(change7d) / 100 : 0; // -1..1
  const trendAdj = trend * 5;

  // Micro-caps are inherently noisier; shave a touch so mids/tails that are
  // moving aren't buried under lottery tickets.
  const tierAdj = tier === "micro" ? -4 : 0;

  return Math.max(
    0,
    Math.min(100, momentum + flow + liq + trendAdj + tierAdj),
  );
}

function flagsOf(t: {
  flowRatio: number | null;
  volume: number | null;
  change24h: number | null;
  change7d: number | null;
  athChange: number | null;
  atlChange: number | null;
}): Flag[] {
  const flags: Flag[] = [];
  const flow = t.flowRatio;
  const v = t.volume ?? 0;
  const c24 = t.change24h ?? 0;
  const c7 = t.change7d ?? 0;

  if (flow !== null && flow >= 1) flags.push("hot-flow");
  if (v > 0 && v < 50_000) flags.push("thin");
  if (c7 < -10 && (flow === null || flow < 0.15)) flags.push("fading");
  if (c7 > 8 && c24 > 0 && (t.atlChange ?? 0) < 120) flags.push("waking");
  if (t.athChange !== null && t.athChange > -15) flags.push("near-ath");
  if (t.athChange !== null && t.athChange < -85) flags.push("deep-discount");
  return flags;
}

export function scoreToken(m: RawMarket): ScoredToken {
  const change1h = pct(m.price_change_percentage_1h_in_currency);
  const change24h =
    pct(m.price_change_percentage_24h_in_currency) ??
    pct(m.price_change_percentage_24h);
  const change7d = pct(m.price_change_percentage_7d_in_currency);
  const marketCap = pct(m.market_cap);
  const volume = pct(m.total_volume);
  const fdv = pct(m.fully_diluted_valuation);

  const flowRatio =
    marketCap && marketCap > 0 && volume !== null ? volume / marketCap : null;
  const fdvMcap = marketCap && marketCap > 0 && fdv ? fdv / marketCap : null;

  const tier = tierOf(marketCap, m.market_cap_rank);
  const pulse = pulseOf(change1h, change24h, change7d);
  const athChange = pct(m.ath_change_percentage);
  const atlChange = pct(m.atl_change_percentage);

  const flags = flagsOf({
    flowRatio,
    volume,
    change24h,
    change7d,
    athChange,
    atlChange,
  });

  const signal = signalOf({ pulse, flowRatio, volume, change7d, tier });

  return {
    id: m.id,
    symbol: (m.symbol || "").toUpperCase(),
    name: m.name,
    image: m.image,
    price: pct(m.current_price),
    marketCap,
    rank: m.market_cap_rank,
    fdv,
    volume,
    change1h,
    change24h,
    change7d,
    circulating: pct(m.circulating_supply),
    totalSupply: pct(m.total_supply),
    athChange,
    atlChange,
    sparkline: m.sparkline_in_7d?.price?.filter((n) => Number.isFinite(n)) ?? [],
    flowRatio,
    fdvMcap,
    pulse: Math.round(pulse * 10) / 10,
    signal: Math.round(signal * 10) / 10,
    tier,
    flags,
  };
}

export interface Breadth {
  count: number;
  upShare24h: number; // 0..1 fraction of tokens up on 24h
  upShare7d: number;
  medianChange24h: number;
  medianChange7d: number;
  advancers24h: number;
  decliners24h: number;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Breadth of the long tail (tier !== "major"). */
export function computeBreadth(tokens: ScoredToken[]): Breadth {
  const tail = tokens.filter((t) => t.tier !== "major");
  const c24 = tail.map((t) => t.change24h).filter((n): n is number => n !== null);
  const c7 = tail.map((t) => t.change7d).filter((n): n is number => n !== null);
  const adv = c24.filter((n) => n > 0).length;
  return {
    count: tail.length,
    upShare24h: c24.length ? adv / c24.length : 0,
    upShare7d: c7.length ? c7.filter((n) => n > 0).length / c7.length : 0,
    medianChange24h: median(c24),
    medianChange7d: median(c7),
    advancers24h: adv,
    decliners24h: c24.length - adv,
  };
}
