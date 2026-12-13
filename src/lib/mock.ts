import type { RawMarket } from "./coingecko";
import type { ChainCheck } from "./solana";

/** Deterministic mock on-chain check (CAUDA_MOCK=1 only). */
export function mockChainCheck(id: string): ChainCheck {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const top = 0.08 + ((h >>> 3) % 70) / 100;
  return {
    mint: "MockMint" + (h % 9999),
    token2022: h % 11 === 0,
    mintAuthorityRenounced: h % 5 !== 0,
    freezeAuthorityNone: h % 7 !== 0,
    topHolderPct: top,
    top10Pct: Math.min(0.98, top + 0.12 + ((h >>> 7) % 22) / 100),
  };
}

/**
 * Deterministic mock Solana-ecosystem feed. Used only when CAUDA_MOCK=1, so
 * the UI can be developed and demoed without a live key or network. Shapes
 * match CoinGecko /coins/markets exactly, so it flows through the real
 * scoring engine untouched.
 */

function rng(seed: number) {
  // Scramble the seed so small consecutive seeds don't yield near-identical
  // first draws, then warm up the generator.
  let s = ((seed + 1) * 2654435761) % 2147483647;
  if (s <= 0) s += 2147483646;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) next();
  return next;
}

function spark(seed: number, drift: number): { price: number[] } {
  const r = rng(seed * 7 + 3);
  let p = 1 + r();
  const out: number[] = [];
  for (let i = 0; i < 168; i++) {
    p = Math.max(0.0001, p * (1 + (r() - 0.5) * 0.06 + drift / 168));
    out.push(p);
  }
  return { price: out };
}

const NAMES: [string, string, number][] = [
  ["Jupiter", "jup", 1_400_000_000],
  ["Jito", "jto", 780_000_000],
  ["Raydium", "ray", 620_000_000],
  ["Pyth Network", "pyth", 540_000_000],
  ["Helium", "hnt", 410_000_000],
  ["Kamino", "kmno", 190_000_000],
  ["Drift", "drift", 150_000_000],
  ["Tensor", "tnsr", 96_000_000],
  ["Meteora", "met", 72_000_000],
  ["Marginfi", "mrgn", 61_000_000],
  ["Sanctum", "cloud", 48_000_000],
  ["Parcl", "prcl", 39_000_000],
  ["deBridge", "dbr", 33_000_000],
  ["Zeta", "zex", 27_000_000],
  ["Save", "save", 21_000_000],
  ["Orca", "orca", 180_000_000],
  ["Wormhole", "w", 320_000_000],
  ["Grass", "grass", 240_000_000],
  ["Render", "render", 1_100_000_000],
  ["Bonk", "bonk", 900_000_000],
  ["dogwifhat", "wif", 700_000_000],
  ["Popcat", "popcat", 210_000_000],
  ["Cloudbreak", "cbk", 14_500_000],
  ["Loopscale", "loop", 9_200_000],
  ["Fragmetric", "frag", 7_100_000],
  ["Carrot", "crt", 5_400_000],
  ["Exponent", "expo", 3_900_000],
  ["Adrena", "adx", 2_800_000],
  ["Texture", "txt", 1_950_000],
  ["Divvy", "divvy", 1_200_000],
  ["Honey", "hny", 820_000],
  ["Flash Trade", "flash", 44_000_000],
  ["Lifinity", "lfnty", 18_000_000],
  ["Solayer", "layer", 160_000_000],
  ["Sonic SVM", "sonic", 85_000_000],
  ["Debridge", "de", 640_000],
  ["Nosana", "nos", 31_000_000],
  ["Streamflow", "strm", 2_300_000],
  ["Mango", "mngo", 12_000_000],
  ["Squads", "sqd", 6_600_000],
];

export function mockMarkets(): RawMarket[] {
  return NAMES.map(([name, sym, mcap], i) => {
    const r = rng(i + 11);
    const c24 = (r() - 0.46) * 34;
    const c1h = (r() - 0.5) * 6;
    const c7d = (r() - 0.45) * 70;
    const drift = c7d / 100;
    const price = mcap / (10_000_000 + r() * 400_000_000);
    const flow = 0.03 + r() * (i % 5 === 0 ? 1.8 : 0.5);
    const volume = mcap * flow;
    const ath = price * (1 + r() * 9);
    const atl = price * (0.05 + r() * 0.4);
    return {
      id: name.toLowerCase().replace(/\s+/g, "-"),
      symbol: sym,
      name,
      image: `https://assets.coingecko.com/coins/images/1/large/placeholder.png`,
      current_price: price,
      market_cap: mcap,
      market_cap_rank: i + 12,
      fully_diluted_valuation: mcap * (1 + r() * 2.5),
      total_volume: volume,
      high_24h: price * 1.08,
      low_24h: price * 0.92,
      price_change_percentage_1h_in_currency: c1h,
      price_change_percentage_24h_in_currency: c24,
      price_change_percentage_7d_in_currency: c7d,
      price_change_percentage_24h: c24,
      circulating_supply: mcap / price,
      total_supply: (mcap / price) * (1 + r()),
      ath,
      ath_change_percentage: ((price - ath) / ath) * 100,
      atl,
      atl_change_percentage: ((price - atl) / atl) * 100,
      last_updated: new Date().toISOString(),
      sparkline_in_7d: spark(i + 1, drift),
    } satisfies RawMarket;
  });
}

export function mockMajors(): RawMarket[] {
  const base = mockMarkets();
  const btc: RawMarket = {
    ...base[0],
    id: "bitcoin",
    symbol: "btc",
    name: "Bitcoin",
    current_price: 98000,
    market_cap: 1_950_000_000_000,
    market_cap_rank: 1,
    price_change_percentage_24h_in_currency: 1.4,
    price_change_percentage_24h: 1.4,
    price_change_percentage_7d_in_currency: 4.2,
    price_change_percentage_1h_in_currency: 0.2,
  };
  const sol: RawMarket = {
    ...base[0],
    id: "solana",
    symbol: "sol",
    name: "Solana",
    current_price: 205,
    market_cap: 110_000_000_000,
    market_cap_rank: 5,
    price_change_percentage_24h_in_currency: 3.1,
    price_change_percentage_24h: 3.1,
    price_change_percentage_7d_in_currency: 9.6,
    price_change_percentage_1h_in_currency: 0.6,
  };
  return [btc, sol];
}
