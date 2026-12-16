/**
 * CoinGecko data layer.
 *
 * Built for the CoinGecko x Superteam "Long Tail" Solana hackathon (Dec 2026).
 * All market data in Cauda comes from the CoinGecko API.
 *
 * Works with either tier:
 *  - If COINGECKO_API_KEY is set  -> Pro / Analyst endpoint (pro-api.coingecko.com)
 *  - Else if COINGECKO_DEMO_KEY   -> Public endpoint with a demo key header
 *  - Else                         -> Public endpoint, unauthenticated (rate limited)
 *
 * The key never leaves the server: every browser request goes through our
 * /api/* routes, which call these helpers.
 */

import { readEnv } from "./env";

const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const PUBLIC_BASE = "https://api.coingecko.com/api/v3";

function proKey() {
  return readEnv("COINGECKO_API_KEY");
}
function demoKey() {
  return readEnv("COINGECKO_DEMO_KEY");
}

export function coingeckoTier(): "pro" | "demo" | "public" {
  return proKey() ? "pro" : demoKey() ? "demo" : "public";
}

function base() {
  return proKey() ? PRO_BASE : PUBLIC_BASE;
}

function headers(): HeadersInit {
  const h: Record<string, string> = { accept: "application/json" };
  const pro = proKey();
  const demo = demoKey();
  if (pro) h["x-cg-pro-api-key"] = pro;
  else if (demo) h["x-cg-demo-api-key"] = demo;
  return h;
}

export class CoinGeckoError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "CoinGeckoError";
  }
}

async function cg<T>(
  path: string,
  { revalidate = 900 }: { revalidate?: number } = {},
): Promise<T> {
  const url = `${base()}${path}`;
  const res = await fetch(url, {
    headers: headers(),
    next: { revalidate },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new CoinGeckoError(
      res.status,
      `CoinGecko ${res.status} on ${path}${body ? `: ${body.slice(0, 200)}` : ""}`,
    );
  }
  return (await res.json()) as T;
}

// ----- Shapes (subset of CoinGecko /coins/markets) -----

export interface RawMarket {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  fully_diluted_valuation: number | null;
  total_volume: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_change_percentage_1h_in_currency?: number | null;
  price_change_percentage_24h_in_currency?: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  price_change_percentage_24h?: number | null;
  circulating_supply: number | null;
  total_supply: number | null;
  ath: number | null;
  ath_change_percentage: number | null;
  atl: number | null;
  atl_change_percentage: number | null;
  last_updated: string | null;
  sparkline_in_7d?: { price: number[] } | null;
}

export interface GlobalData {
  total_market_cap: Record<string, number>;
  total_volume: Record<string, number>;
  market_cap_change_percentage_24h_usd: number;
  market_cap_percentage: Record<string, number>;
  active_cryptocurrencies: number;
}

/**
 * Pull the Solana-ecosystem markets. CoinGecko caps per_page at 250; we grab
 * the first two pages to get a wide long tail without hammering the API.
 */
export async function getSolanaMarkets(pages = 2): Promise<RawMarket[]> {
  const out: RawMarket[] = [];
  for (let page = 1; page <= pages; page++) {
    const batch = await cg<RawMarket[]>(
      `/coins/markets?vs_currency=usd&category=solana-ecosystem` +
        `&order=market_cap_desc&per_page=250&page=${page}` +
        `&sparkline=true&price_change_percentage=1h,24h,7d`,
      { revalidate: 900 },
    );
    out.push(...batch);
    if (batch.length < 250) break; // no more pages
  }
  return out;
}

/** Market rows for a specific set of CoinGecko ids (e.g. for a share card). */
export async function getMarketsByIds(ids: string[]): Promise<RawMarket[]> {
  if (ids.length === 0) return [];
  return cg<RawMarket[]>(
    `/coins/markets?vs_currency=usd&ids=${ids.map(encodeURIComponent).join(",")}` +
      `&order=market_cap_desc&per_page=50&page=1` +
      `&sparkline=false&price_change_percentage=1h,24h,7d`,
    { revalidate: 900 },
  );
}

/** Majors for the breadth benchmark (BTC -> the long tail). */
export async function getMajors(): Promise<RawMarket[]> {
  return cg<RawMarket[]>(
    `/coins/markets?vs_currency=usd&ids=bitcoin,solana` +
      `&order=market_cap_desc&per_page=10&page=1` +
      `&sparkline=false&price_change_percentage=1h,24h,7d`,
    { revalidate: 900 },
  );
}

export async function getGlobal(): Promise<GlobalData> {
  const wrapped = await cg<{ data: GlobalData }>(`/global`, {
    revalidate: 1800,
  });
  return wrapped.data;
}

/**
 * Map of Solana SPL mint address -> CoinGecko coin identity. Powers the
 * read-only holdings scanner: we resolve a wallet's on-chain mints to the
 * coins CoinGecko tracks. The list is large and stable, so cache it hard.
 */
export interface CoinListEntry {
  id: string;
  symbol: string;
  name: string;
  platforms?: Record<string, string>;
}

export async function getSolanaMintMap(): Promise<
  Map<string, { id: string; symbol: string; name: string }>
> {
  const list = await cg<CoinListEntry[]>(
    `/coins/list?include_platform=true`,
    { revalidate: 3600 },
  );
  const map = new Map<string, { id: string; symbol: string; name: string }>();
  for (const c of list) {
    const mint = c.platforms?.solana;
    if (mint && mint.length > 0) {
      map.set(mint, { id: c.id, symbol: c.symbol, name: c.name });
    }
  }
  return map;
}

/** Reverse of the mint map: CoinGecko coin id -> Solana SPL mint address. */
export async function getSolanaIdMintMap(): Promise<Map<string, string>> {
  const list = await cg<CoinListEntry[]>(`/coins/list?include_platform=true`, {
    revalidate: 3600,
  });
  const map = new Map<string, string>();
  for (const c of list) {
    const mint = c.platforms?.solana;
    if (mint && mint.length > 0) map.set(c.id, mint);
  }
  return map;
}

export interface MarketChart {
  prices: [number, number][];
  total_volumes: [number, number][];
}

export async function getMarketChart(
  id: string,
  days: string,
): Promise<MarketChart> {
  return cg<MarketChart>(
    `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${encodeURIComponent(days)}`,
    { revalidate: 900 },
  );
}
