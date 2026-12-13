import { NextResponse } from "next/server";
import { getSolanaIdMintMap } from "@/lib/coingecko";
import { chainCheck, type ChainCheck } from "@/lib/solana";
import { isMock } from "@/lib/env";

export const runtime = "nodejs";
export const revalidate = 0;

/** Deterministic fake chain check for CAUDA_MOCK local runs. */
function mockChain(id: string): ChainCheck {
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

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  if (isMock()) {
    return NextResponse.json(mockChain(id));
  }

  try {
    const idMap = await getSolanaIdMintMap();
    const mint = idMap.get(id);
    if (!mint) {
      return NextResponse.json(
        { error: "No Solana mint tracked for this token." },
        { status: 404 },
      );
    }
    const check = await chainCheck(mint);
    return NextResponse.json(check);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Chain check failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
