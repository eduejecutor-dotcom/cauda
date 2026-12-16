import { NextResponse } from "next/server";
import { getGlobal, CoinGeckoError } from "@/lib/coingecko";
import { isMock } from "@/lib/env";

export const runtime = "nodejs";
export const revalidate = 1800;

export async function GET() {
  if (isMock()) {
    return NextResponse.json({
      totalMarketCap: 3_420_000_000_000,
      totalVolume: 142_000_000_000,
      marketCapChange24h: 1.9,
      btcDominance: 55.3,
      solDominance: 3.21,
      activeCoins: 18420,
    });
  }
  try {
    const g = await getGlobal();
    return NextResponse.json({
      totalMarketCap: g.total_market_cap?.usd ?? null,
      totalVolume: g.total_volume?.usd ?? null,
      marketCapChange24h: g.market_cap_change_percentage_24h_usd ?? null,
      btcDominance: g.market_cap_percentage?.btc ?? null,
      solDominance: g.market_cap_percentage?.sol ?? null,
      activeCoins: g.active_cryptocurrencies ?? null,
    });
  } catch (err) {
    const status = err instanceof CoinGeckoError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Failed to load global data";
    return NextResponse.json({ error: message }, { status: status === 429 ? 429 : 502 });
  }
}
