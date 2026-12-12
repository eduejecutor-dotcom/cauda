import type { ScoredToken, Breadth } from "./scoring";

export type { ScoredToken, Breadth };

export interface MarketsResponse {
  updatedAt: string;
  tier: "pro" | "demo" | "public";
  source: string;
  count: number;
  breadth: Breadth;
  majors: ScoredToken[];
  tokens: ScoredToken[];
}

export interface GlobalResponse {
  totalMarketCap: number | null;
  totalVolume: number | null;
  marketCapChange24h: number | null;
  btcDominance: number | null;
  solDominance: number | null;
  activeCoins: number | null;
}
