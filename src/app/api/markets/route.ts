import { NextResponse } from "next/server";
import {
  getSolanaMarkets,
  getMajors,
  coingeckoTier,
  CoinGeckoError,
} from "@/lib/coingecko";
import { scoreToken, computeBreadth } from "@/lib/scoring";
import { mockMarkets, mockMajors } from "@/lib/mock";
import { isMock } from "@/lib/env";

export const runtime = "nodejs";
export const revalidate = 900;

export async function GET() {
  try {
    const [raw, majorsRaw] = isMock()
      ? [mockMarkets(), mockMajors()]
      : await Promise.all([getSolanaMarkets(2), getMajors()]);

    const tokens = raw
      .map(scoreToken)
      // keep rows that actually have a market cap / price to rank on
      .filter((t) => t.price !== null);

    const breadth = computeBreadth(tokens);
    const majors = majorsRaw.map(scoreToken);

    return NextResponse.json(
      {
        updatedAt: new Date().toISOString(),
        tier: coingeckoTier(),
        source: "CoinGecko API",
        count: tokens.length,
        breadth,
        majors,
        tokens,
      },
      {
        headers: {
          "cache-control":
            "s-maxage=900, stale-while-revalidate=1800",
        },
      },
    );
  } catch (err) {
    const status = err instanceof CoinGeckoError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Failed to load market data";
    return NextResponse.json(
      { error: message, tier: coingeckoTier() },
      { status: status === 429 ? 429 : 502 },
    );
  }
}
