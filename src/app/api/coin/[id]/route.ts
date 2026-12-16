import { NextRequest, NextResponse } from "next/server";
import { getMarketChart, CoinGeckoError } from "@/lib/coingecko";
import { isMock } from "@/lib/env";

export const runtime = "nodejs";
export const revalidate = 900;

function mockChart(id: string, days: string): [number, number][] {
  const points = days === "1" ? 48 : days === "7" ? 84 : days === "90" ? 90 : 120;
  let seed = [...id].reduce((a, c) => a + c.charCodeAt(0), 7);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) rnd();
  let p = 0.5 + rnd() * 4;
  const now = Date.now();
  const span = Number(days === "max" ? 365 : days) * 86_400_000;
  const out: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    p = Math.max(0.0001, p * (1 + (rnd() - 0.49) * 0.07));
    out.push([now - span + (i / (points - 1)) * span, p]);
  }
  return out;
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const days = req.nextUrl.searchParams.get("days") ?? "7";
  const allowed = new Set(["1", "7", "30", "90", "365", "max"]);
  if (!/^[a-z0-9-]{1,100}$/.test(id)) {
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  }
  const safeDays = allowed.has(days) ? days : "7";
  if (isMock()) {
    const prices = mockChart(id, safeDays);
    return NextResponse.json({ id, days: safeDays, prices, volumes: [] });
  }
  try {
    const chart = await getMarketChart(id, safeDays);
    return NextResponse.json({
      id,
      days: safeDays,
      prices: chart.prices,
      volumes: chart.total_volumes,
    });
  } catch (err) {
    const status = err instanceof CoinGeckoError ? err.status : 500;
    const message = err instanceof Error ? err.message : "Failed to load coin chart";
    return NextResponse.json({ error: message }, { status: status === 429 ? 429 : 502 });
  }
}
