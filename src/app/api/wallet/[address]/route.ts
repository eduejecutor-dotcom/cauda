import { NextResponse } from "next/server";
import {
  getSolanaMarkets,
  getSolanaMintMap,
  CoinGeckoError,
} from "@/lib/coingecko";
import { getHoldings, isLikelySolanaAddress } from "@/lib/solana";
import { scoreToken, type ScoredToken } from "@/lib/scoring";
import { isMock } from "@/lib/env";
import { mockMarkets } from "@/lib/mock";

export const runtime = "nodejs";
export const revalidate = 0;

export interface WalletHolding {
  token: ScoredToken;
  amount: number;
  valueUsd: number | null;
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ address: string }> },
) {
  const { address } = await ctx.params;
  if (!isLikelySolanaAddress(address)) {
    return NextResponse.json(
      { error: "That doesn't look like a Solana address." },
      { status: 400 },
    );
  }

  // Demo mode: pretend the wallet holds a few of the tracked tokens.
  if (isMock()) {
    const scored = mockMarkets().map(scoreToken);
    const picks = scored.filter((t) => t.tier !== "major").slice(0, 5);
    const holdings: WalletHolding[] = picks.map((token, i) => {
      const amount = Math.round((5000 / (i + 1)) * 100) / 100;
      return {
        token,
        amount,
        valueUsd: token.price ? token.price * amount : null,
      };
    });
    return NextResponse.json({
      address,
      count: holdings.length,
      totalValueUsd: holdings.reduce((s, h) => s + (h.valueUsd ?? 0), 0),
      holdings,
      untracked: 3,
    });
  }

  try {
    const [onchain, mintMap, markets] = await Promise.all([
      getHoldings(address),
      getSolanaMintMap(),
      getSolanaMarkets(2),
    ]);

    const scoredById = new Map(markets.map((m) => [m.id, scoreToken(m)]));

    const holdings: WalletHolding[] = [];
    let untracked = 0;
    for (const h of onchain) {
      const cg = mintMap.get(h.mint);
      if (!cg) {
        untracked++;
        continue;
      }
      const token = scoredById.get(cg.id);
      if (!token) {
        untracked++; // known to CoinGecko but outside the Solana tail set
        continue;
      }
      holdings.push({
        token,
        amount: h.amount,
        valueUsd: token.price ? token.price * h.amount : null,
      });
    }

    holdings.sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));

    return NextResponse.json({
      address,
      count: holdings.length,
      totalValueUsd: holdings.reduce((s, h) => s + (h.valueUsd ?? 0), 0),
      holdings,
      untracked,
    });
  } catch (err) {
    const status = err instanceof CoinGeckoError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Failed to scan wallet";
    return NextResponse.json({ error: message }, { status: status === 429 ? 429 : 502 });
  }
}
