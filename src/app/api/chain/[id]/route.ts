import { NextResponse } from "next/server";
import { getSolanaIdMintMap } from "@/lib/coingecko";
import { chainCheck } from "@/lib/solana";
import { isMock } from "@/lib/env";
import { mockChainCheck } from "@/lib/mock";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  if (isMock()) {
    return NextResponse.json(mockChainCheck(id));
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
