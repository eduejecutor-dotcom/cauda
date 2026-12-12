# Cauda — Solana's long tail, scored

A market terminal for the **long tail of the Solana ecosystem**. Cauda pulls
live market data from the **CoinGecko API** and turns it into something you can
actually scan: every token below the majors gets a momentum/flow **signal**,
risk **flags**, and a place in the **breadth** picture — from Bitcoin down to the
micro-caps.

Built for the **CoinGecko × Superteam "Long Tail" hackathon** (Dec 2026),
Analytics / data & media track.

![Cauda](docs/screenshot.png)

## What it does

- **Scored tail table** — the Solana-ecosystem markets from CoinGecko, each with:
  - a **Long-tail signal** (0–100): a blend of momentum and *healthy* turnover,
    with illiquid books penalised. A discovery aid, not a rating.
  - **Flow** (24h volume ÷ market cap): above 1× means volume rivals the whole
    cap — a breakout, or churn.
  - **Pulse** momentum, size **tiers** (mid / tail / micro) and risk flags
    (`hot-flow`, `thin`, `fading`, `waking`, `near-ath`).
- **Tail breadth** — advancers vs decliners, median move, benchmarked against
  BTC and SOL. "From Bitcoin to the long tail."
- **Score my bags** — paste any Solana address and Cauda reads its SPL balances
  **on-chain** (read-only, nothing signed) and scores the tracked tail tokens it
  holds.
- Live refresh, filters, sorting, and a per-token detail drawer with a CoinGecko
  price chart.

Everything is deterministic math over public CoinGecko fields. **Not financial
advice.**

## How CoinGecko data is used

| Endpoint | Used for |
| --- | --- |
| `/coins/markets?category=solana-ecosystem` | the scored tail table + breadth |
| `/coins/markets?ids=bitcoin,solana` | BTC/SOL benchmarks |
| `/global` | overall market context |
| `/coins/{id}/market_chart` | per-token detail chart |
| `/coins/list?include_platform=true` | mapping wallet SPL mints → CoinGecko coins |

The API key lives only on the server; the browser talks to Cauda's own `/api/*`
routes, never to CoinGecko directly.

## Run locally

```bash
npm install
cp .env.example .env.local   # add COINGECKO_API_KEY (optional; falls back to public API)
npm run dev
```

No key handy? Run with mock data (no network needed):

```bash
CAUDA_MOCK=1 npm run dev
```

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4. No chart
library — sparklines and charts are hand-rolled SVG. Deploys on Vercel.

## Environment

See [`.env.example`](.env.example). `COINGECKO_API_KEY` is optional but
recommended; `SOLANA_RPC_URL` lets you point the holdings scanner at a dedicated
RPC.
