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
