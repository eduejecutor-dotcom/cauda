import { ImageResponse } from "next/og";
import { getMarketsByIds, getSolanaIdMintMap } from "@/lib/coingecko";
import { scoreToken, type TailTier } from "@/lib/scoring";
import { chainCheck } from "@/lib/solana";
import { chainVerdict, type ChainRisk } from "@/lib/read";
import { isMock } from "@/lib/env";
import { mockMarkets, mockChainCheck } from "@/lib/mock";
import { fmtPrice, fmtPct, fmtUsdCompact } from "@/lib/format";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Cauda — token snapshot";

const AMBER = "#f6b73c";
const UP = "#4ade80";
const DOWN = "#f87171";
const INK = "#f4f4f5";
const DIM = "#a1a1aa";
const FAINT = "#6b6b74";

const TIER_LABEL: Record<TailTier, string> = {
  major: "MAJOR",
  mid: "MID",
  tail: "TAIL",
  micro: "MICRO",
};

const VERDICT: Record<ChainRisk, { label: string; color: string }> = {
  ok: { label: "On-chain: OK", color: UP },
  caution: { label: "On-chain: Caution", color: AMBER },
  risk: { label: "On-chain: High rug risk", color: DOWN },
};

function Logo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <svg width="46" height="40" viewBox="0 0 112 96" fill="none">
        <path
          d="M6 78 C 16 78 20 20 32 20 C 44 20 46 62 60 70 C 74 78 90 74 106 74"
          stroke={AMBER}
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="32" cy="20" r="8" fill={AMBER} />
      </svg>
      <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: INK, letterSpacing: -1 }}>
        Cauda
      </div>
    </div>
  );
}

export async function tokenCard(id: string) {
  // ---- token market data ----
  let raw = null;
  try {
    raw = isMock()
      ? mockMarkets().find((m) => m.id === id) ?? null
      : (await getMarketsByIds([id]))[0] ?? null;
  } catch {
    /* ignore */
  }

  // Fallback: generic Cauda card if the token can't be resolved.
  if (!raw) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#0a0a0b",
            padding: 72,
            fontFamily: "sans-serif",
          }}
        >
          <Logo />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 68, fontWeight: 700, color: INK, letterSpacing: -2 }}>
              Solana&apos;s long tail,
            </div>
            <div style={{ display: "flex", fontSize: 68, fontWeight: 700, color: AMBER, letterSpacing: -2 }}>
              scored.
            </div>
            <div style={{ display: "flex", fontSize: 26, color: DIM, marginTop: 18 }}>
              Live CoinGecko data · momentum &amp; flow signals · on-chain rug check
            </div>
          </div>
          <div style={{ fontSize: 24, color: FAINT, display: "flex" }}>
            cauda-plum.vercel.app
          </div>
        </div>
      ),
      size,
    );
  }

  const t = scoreToken(raw);

  // ---- on-chain verdict (best effort) ----
  let level: ChainRisk | null = null;
  let bridged = false;
  try {
    const chain = isMock()
      ? mockChainCheck(id)
      : await (async () => {
          const mint = (await getSolanaIdMintMap()).get(id);
          return mint ? await chainCheck(mint) : null;
        })();
    if (chain) {
      const v = chainVerdict(
        chain.mintAuthorityRenounced,
        chain.freezeAuthorityNone,
        chain.top10Pct,
        t.marketCap,
        t.name,
      );
      level = v.level;
      bridged = v.bridged;
    }
  } catch {
    /* ignore */
  }

  const sig = Math.round(t.signal);
  const c24 = t.change24h ?? 0;
  const c24Color = c24 > 0 ? UP : c24 < 0 ? DOWN : DIM;
  const initials = (t.symbol || "?").slice(0, 2).toUpperCase();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0a0a0b",
          padding: 64,
          fontFamily: "sans-serif",
        }}
      >
        {/* header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Logo />
          <div style={{ fontSize: 22, color: FAINT, display: "flex" }}>
            cauda-plum.vercel.app
          </div>
        </div>

        {/* token identity */}
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 112,
              height: 112,
              borderRadius: 999,
              background: "rgba(246,183,60,0.12)",
              border: `2px solid rgba(246,183,60,0.35)`,
              color: AMBER,
              fontSize: 44,
              fontWeight: 700,
            }}
          >
            {initials}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ display: "flex", fontSize: 58, fontWeight: 700, color: INK, letterSpacing: -1.5 }}>
                {t.name}
              </div>
              <div style={{ display: "flex", fontSize: 26, color: DIM, fontWeight: 600 }}>{t.symbol}</div>
              <div
                style={{
                  display: "flex",
                  fontSize: 20,
                  color: AMBER,
                  letterSpacing: 1,
                  fontWeight: 700,
                }}
              >
                {TIER_LABEL[t.tier]}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 6 }}>
              <div style={{ display: "flex", fontSize: 46, fontWeight: 700, color: INK }}>
                {fmtPrice(t.price)}
              </div>
              <div style={{ display: "flex", fontSize: 30, color: c24Color, fontWeight: 600 }}>
                {`${fmtPct(c24)} 24h`}
              </div>
            </div>
          </div>
        </div>

        {/* signal + verdict */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ fontSize: 24, color: DIM, width: 150, display: "flex" }}>
              Signal
            </div>
            <div
              style={{
                display: "flex",
                width: 520,
                height: 20,
                borderRadius: 999,
                background: "rgba(255,255,255,0.08)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.max(3, Math.min(100, sig))}%`,
                  height: "100%",
                  background: AMBER,
                  display: "flex",
                }}
              />
            </div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: INK }}>{sig}</div>
            <div style={{ display: "flex", fontSize: 22, color: FAINT }}>/100</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {level && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 22px",
                  borderRadius: 999,
                  border: `2px solid ${VERDICT[level].color}55`,
                  background: `${VERDICT[level].color}1a`,
                }}
              >
                <div
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 999,
                    background: VERDICT[level].color,
                    display: "flex",
                  }}
                />
                <div style={{ display: "flex", fontSize: 26, color: VERDICT[level].color, fontWeight: 600 }}>
                  {bridged ? "On-chain: Bridged asset" : VERDICT[level].label}
                </div>
              </div>
            )}
            <div
              style={{
                display: "flex",
                padding: "12px 22px",
                borderRadius: 999,
                border: "2px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.03)",
                fontSize: 24,
                color: DIM,
              }}
            >
              {`Vol ${fmtUsdCompact(t.volume)} · Cap ${fmtUsdCompact(t.marketCap)}`}
            </div>
          </div>
        </div>

        {/* footer */}
        <div style={{ fontSize: 24, color: FAINT, display: "flex" }}>
          Solana&apos;s long tail, scored — on Cauda
        </div>
      </div>
    ),
    size,
  );
}
