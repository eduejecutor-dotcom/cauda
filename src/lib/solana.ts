import { readEnv } from "./env";

/**
 * Minimal Solana RPC access for the read-only holdings scanner. We only ever
 * read: getTokenAccountsByOwner (SPL) + getBalance (native SOL). No keys, no
 * signing, nothing is ever sent. A custom endpoint can be set via
 * SOLANA_RPC_URL (e.g. a Helius URL); otherwise we use the public cluster.
 */

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

function rpcUrl(): string {
  return readEnv("SOLANA_RPC_URL") || DEFAULT_RPC;
}

export function isLikelySolanaAddress(addr: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);
}

interface RpcResp<T> {
  result?: T;
  error?: { code: number; message: string };
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`RPC ${method} HTTP ${res.status}`);
  const json = (await res.json()) as RpcResp<T>;
  if (json.error) throw new Error(`RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

interface TokenAccountsResult {
  value: {
    account: {
      data: {
        parsed: {
          info: {
            mint: string;
            tokenAmount: { uiAmount: number | null; decimals: number };
          };
        };
      };
    };
  }[];
}

export interface Holding {
  mint: string;
  amount: number;
}

/** All SPL + Token-2022 holdings with a positive balance. */
export async function getHoldings(owner: string): Promise<Holding[]> {
  const programs = [TOKEN_PROGRAM, TOKEN_2022];
  const results = await Promise.allSettled(
    programs.map((p) =>
      rpc<TokenAccountsResult>("getTokenAccountsByOwner", [
        owner,
        { programId: p },
        { encoding: "jsonParsed" },
      ]),
    ),
  );

  const byMint = new Map<string, number>();
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const acc of r.value.value) {
      const info = acc.account.data.parsed.info;
      const amt = info.tokenAmount.uiAmount ?? 0;
      if (amt > 0) byMint.set(info.mint, (byMint.get(info.mint) ?? 0) + amt);
    }
  }
  return [...byMint.entries()].map(([mint, amount]) => ({ mint, amount }));
}

// ----- On-chain "rug check": read a token's mint straight from Solana -----

interface MintAccountInfo {
  value: {
    data: {
      parsed: {
        info: {
          decimals: number;
          supply: string;
          mintAuthority: string | null;
          freezeAuthority: string | null;
        };
        type: string;
      };
      program: string;
    } | null;
  } | null;
}

interface LargestAccounts {
  value: { address: string; amount: string; uiAmount: number | null }[];
}

export interface ChainCheck {
  mint: string;
  token2022: boolean;
  /** true = mint authority renounced (no one can print more supply). */
  mintAuthorityRenounced: boolean;
  /** true = no freeze authority (no one can freeze your tokens). */
  freezeAuthorityNone: boolean;
  /** Largest single token account's share of supply (0..1), pools included. */
  topHolderPct: number | null;
  /** Top-10 token accounts' share of supply (0..1), pools included. */
  top10Pct: number | null;
}

/**
 * Read a token's mint account and largest holders directly from Solana —
 * the classic on-chain safety signals that a price feed can't give you:
 * can more supply be minted, can balances be frozen, how concentrated is
 * ownership. Read-only; nothing is signed or sent.
 */
export async function chainCheck(mint: string): Promise<ChainCheck> {
  const [infoR, largestR] = await Promise.allSettled([
    rpc<MintAccountInfo>("getAccountInfo", [mint, { encoding: "jsonParsed" }]),
    rpc<LargestAccounts>("getTokenLargestAccounts", [
      mint,
      { commitment: "confirmed" },
    ]),
  ]);

  if (infoR.status !== "fulfilled" || !infoR.value?.value?.data?.parsed) {
    throw new Error("Mint account not found or not a token mint");
  }
  const data = infoR.value.value.data;
  const info = data.parsed.info;
  const decimals = info.decimals ?? 0;
  const supplyUi = Number(info.supply) / 10 ** decimals;

  let topHolderPct: number | null = null;
  let top10Pct: number | null = null;
  if (largestR.status === "fulfilled" && supplyUi > 0) {
    const accts = largestR.value.value ?? [];
    const ui = accts.map((a) => a.uiAmount ?? 0);
    if (ui.length > 0) {
      topHolderPct = Math.min(1, ui[0] / supplyUi);
      const top10 = ui.slice(0, 10).reduce((s, n) => s + n, 0);
      top10Pct = Math.min(1, top10 / supplyUi);
    }
  }

  return {
    mint,
    token2022: data.program === "spl-token-2022",
    mintAuthorityRenounced: info.mintAuthority === null,
    freezeAuthorityNone: info.freezeAuthority === null,
    topHolderPct,
    top10Pct,
  };
}
