# Cauda — Solana's long tail, scored

A market terminal for the **long tail of the Solana ecosystem**. Cauda pulls
live market data from the **CoinGecko API** and turns it into something you can
actually scan: every token below the majors gets a momentum/flow **signal**, an
on-chain **rug check**, risk **flags**, and a place in the **breadth** picture —
from Bitcoin down to the micro-caps.

Built from scratch for the **CoinGecko × Superteam "Long Tail" hackathon**
(Dec 2026), **Analytics, Data & Media** track.

**Live:** <https://cauda-plum.vercel.app>

![Cauda dashboard](docs/cauda-dashboard.png)

## What it does

- **Scored tail table** — the Solana-ecosystem markets from CoinGecko, each with:
  - a **Long-tail signal** (0–100): a blend of momentum and *healthy* turnover,
    with illiquid books penalised. A discovery aid, not a rating.
  - **Flow** (24h volume ÷ market cap): above 1× means volume rivals the whole
    cap — a breakout, or churn.
  - **Pulse** momentum, size **tiers** (mid / tail / micro) and risk flags
    (`hot-flow`, `thin`, `fading`, `waking`, `near-ath`).
- **On-chain rug check** — for each token Cauda reads Solana directly and
  surfaces the classic **mint-level** rug vectors: open **mint authority**, open
  **freeze authority**, and **holder concentration** (top-1 / top-10). The
  verdict is a plain 🟢 **OK** / 🟠 **Caution** — it checks the token's mint, not
  smart-contract exploit risk, and bridged/wrapped assets are labelled as such
  instead of being flagged as rugs.
- **Tail breadth** — advancers vs decliners, median move, benchmarked against
  BTC and SOL. "From Bitcoin to the long tail."
- **Score my bags** — paste any Solana address and Cauda reads its SPL balances
  **on-chain** (read-only, nothing signed) and scores the tracked tail tokens it
  holds.
- **The read** — a deterministic, plain-language interpretation of each token
  that *describes* its state, never recommends. Available in **English and
  Spanish** (full UI toggle).
- Live refresh, filters, sorting, a per-token detail drawer with a CoinGecko
  price chart, and shareable per-token links + social cards.

Everything is deterministic math over public data. **Not financial advice.**

## How CoinGecko data is used

| Endpoint | Used for |
| --- | --- |
| `/coins/markets?category=solana-ecosystem` | the scored tail table + breadth |
| `/coins/markets?ids=bitcoin,solana` | BTC/SOL benchmarks |
| `/global` | overall market context |
| `/coins/{id}/market_chart` | per-token detail chart |
| `/coins/list?include_platform=true` | mapping wallet SPL mints → CoinGecko coins |

The API key lives only on the server; the browser talks to Cauda's own `/api/*`
routes, never to CoinGecko directly. Data is attributed as **"Data by CoinGecko
API"** wherever it is shown, following the CoinGecko attribution guide.

## How Solana is used

Cauda reads Solana directly over JSON-RPC (`SOLANA_RPC_URL`, e.g. a Helius
endpoint; falls back to the public cluster). Everything is **read-only** — Cauda
never requests a signature or builds a transaction.

| RPC method | Used for |
| --- | --- |
| `getTokenAccountsByOwner` + `getBalance` | **Score my bags**: a wallet's SPL token balances and native SOL |
| `getAccountInfo` (jsonParsed) | **rug check**: a mint's mint & freeze authority |
| `getTokenLargestAccounts` | **rug check**: top-holder / top-10 concentration |

Per-token pages (`/token/<id>`) are deep-linkable and render dynamic Solana
token cards (symbol, price, signal, on-chain verdict) for sharing on X and other
platforms.

![On-chain rug check — caution](docs/cauda-chain-caution.png)
![On-chain rug check — ok](docs/cauda-chain-ok.png)
![Cauda demo](docs/cauda-demo.gif)

## Run locally

```bash
npm install
cp .env.example .env.local   # add your CoinGecko key (see Environment below)
npm run dev
```

No key handy? Run with deterministic mock data — no network or key needed:

```bash
CAUDA_MOCK=1 npm run dev
```

Then open <http://localhost:3000>.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4. No chart
library — sparklines and charts are hand-rolled SVG. Deploys on Vercel.

## Environment

See [`.env.example`](.env.example).

- `COINGECKO_API_KEY` — Pro/Analyst key → `pro-api.coingecko.com` (use the
  Analyst key emailed on hackathon registration). If unset, Cauda falls back to
  `COINGECKO_DEMO_KEY`, and failing that to the rate-limited public API.
- `COINGECKO_DEMO_KEY` — a CoinGecko *demo* key (used only when
  `COINGECKO_API_KEY` is unset).
- `SOLANA_RPC_URL` — Solana RPC for the read-only holdings scanner and rug
  check. A Helius/QuickNode URL is more reliable than the public cluster.
- `CAUDA_MOCK=1` — serve deterministic mock data with no network/key (local demo).

## Built for the hackathon

Cauda was built from scratch during the build window (1–15 Dec 2026) for the
CoinGecko × Superteam Long Tail hackathon, **Analytics, Data & Media** track.
