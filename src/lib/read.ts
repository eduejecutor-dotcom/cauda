/**
 * Plain-language "reads" for Cauda.
 *
 * These turn the deterministic signals into a sentence or two a human can
 * skim. They DESCRIBE the current state of the public data — they never tell
 * anyone to buy, sell, or hold. Every read is a data point to consider, not
 * a recommendation. Same ethos as the rest of the app: structure over the
 * raw numbers, no prediction, no advice.
 *
 * All functions are pure and deterministic: given the same ScoredToken(s)
 * they always return the same text. No model calls, no randomness.
 */

import type { ScoredToken } from "./scoring";
import { fmtUsdCompact, fmtRatio } from "./format";

const TIER_WORD: Record<ScoredToken["tier"], string> = {
  major: "a major",
  mid: "a mid-cap",
  tail: "a long-tail",
  micro: "a micro-cap",
};

/** Signal band label, aligned with the meter's 0–100 scale. */
function signalBand(signal: number): "high" | "medium" | "low" {
  if (signal >= 66) return "high";
  if (signal >= 40) return "medium";
  return "low";
}

/** How the token is moving right now, in words. */
function momentumPhrase(t: ScoredToken): string {
  const c24 = t.change24h ?? 0;
  const c7 = t.change7d ?? 0;
  if (c24 >= 8) return "climbing hard today";
  if (c24 >= 2) return "green today";
  if (c24 <= -8) return "selling off today";
  if (c24 <= -2) return "red today";
  if (c7 >= 5) return "flat today after a positive week";
  if (c7 <= -5) return "flat today after a soft week";
  return "roughly flat today";
}

/** Describe the token's attention/flow in plain terms. */
function flowPhrase(t: ScoredToken): string | null {
  const f = t.flowRatio;
  if (f === null) return null;
  if (f >= 1) return `volume is rivalling its whole market cap (${fmtRatio(f)}) — a breakout or wash/churn, worth a closer look`;
  if (f >= 0.3) return `turnover looks healthy (${fmtRatio(f)}) — real trading, easy to move in and out`;
  if (f >= 0.08) return `turnover is modest (${fmtRatio(f)}) — liquid but not especially busy`;
  return `turnover is light (${fmtRatio(f)}) — quiet book`;
}

/** Translate raw flags to a human clause. */
function flagPhrase(t: ScoredToken): string | null {
  const parts: string[] = [];
  if (t.flags.includes("thin")) parts.push("thin liquidity (harder to exit cleanly)");
  if (t.flags.includes("hot-flow")) parts.push("unusually hot flow");
  if (t.flags.includes("fading")) parts.push("fading — down on the week with weak flow");
  if (t.flags.includes("waking")) parts.push("waking up — momentum building off a low");
  if (t.flags.includes("near-ath")) parts.push("trading near its all-time high");
  if (t.flags.includes("deep-discount")) parts.push("sitting far below its all-time high");
  if (parts.length === 0) return null;
  return parts.join("; ");
}

/**
 * A one-to-three sentence read of a single token, for the detail drawer.
 * Describes tier, momentum, flow, flags, and where its signal sits.
 */
export function readToken(t: ScoredToken): string {
  const band = signalBand(t.signal);
  const tier = TIER_WORD[t.tier];
  const sentences: string[] = [];

  // Sentence 1: what it is + how it's moving.
  sentences.push(
    `${t.symbol} is ${tier} token (${fmtUsdCompact(t.marketCap)} cap), ${momentumPhrase(t)}.`,
  );

  // Sentence 2: flow + flags.
  const flow = flowPhrase(t);
  const flags = flagPhrase(t);
  if (flow && flags) sentences.push(`Its ${flow}. Also showing: ${flags}.`);
  else if (flow) sentences.push(`Its ${flow}.`);
  else if (flags) sentences.push(`Flags: ${flags}.`);

  // Sentence 3: where the signal lands — descriptive, not directive.
  const bandText =
    band === "high"
      ? `Its signal is high (${t.signal}): the data shows strong attention and momentum right now.`
      : band === "medium"
        ? `Its signal is medium (${t.signal}): moving with some substance, but no blow-off.`
        : `Its signal is low (${t.signal}): quiet or drifting on the current data.`;
  sentences.push(bandText);

  return sentences.join(" ");
}

export interface HoldingLite {
  token: ScoredToken;
  valueUsd: number | null;
}

export interface HoldingsRead {
  lines: string[];
}

/**
 * A portfolio-level read of a scanned wallet: concentration, how the bags
 * are moving, where the strongest/weakest signals sit, and any flags worth
 * noticing. Observations only — no suggested action.
 */
export function readHoldings(
  holdings: HoldingLite[],
  totalUsd: number,
  untracked: number,
): HoldingsRead {
  const lines: string[] = [];
  if (holdings.length === 0) return { lines };

  const valued = holdings.filter(
    (h) => typeof h.valueUsd === "number" && (h.valueUsd as number) > 0,
  );

  // Concentration: biggest bag's share of total value.
  if (totalUsd > 0 && valued.length > 0) {
    const top = valued.reduce((a, b) =>
      (b.valueUsd as number) > (a.valueUsd as number) ? b : a,
    );
    const share = Math.round(((top.valueUsd as number) / totalUsd) * 100);
    if (valued.length === 1) {
      lines.push(
        `All of your tracked value sits in ${top.token.symbol} — a single-token position.`,
      );
    } else if (share >= 50) {
      lines.push(
        `Heavily concentrated: ${top.token.symbol} is about ${share}% of your tracked value, so it swings the whole bag.`,
      );
    } else if (share >= 30) {
      lines.push(
        `${top.token.symbol} is your largest position (~${share}% of tracked value).`,
      );
    } else {
      lines.push(
        `Fairly spread out — your largest position, ${top.token.symbol}, is ~${share}% of tracked value.`,
      );
    }
  }

  // Breadth of the bags on 24h.
  const c24 = holdings
    .map((h) => h.token.change24h)
    .filter((n): n is number => n !== null);
  if (c24.length > 1) {
    const up = c24.filter((n) => n > 0).length;
    const down = c24.length - up;
    if (up > 0 && down === 0) lines.push(`All ${up} are green on 24h.`);
    else if (down > 0 && up === 0) lines.push(`All ${down} are red on 24h.`);
    else lines.push(`${up} up, ${down} down on 24h.`);
  }

  // Strongest signal in the bag.
  const strongest = holdings.reduce((a, b) =>
    b.token.signal > a.token.signal ? b : a,
  );
  const band = signalBand(strongest.token.signal);
  if (band === "high") {
    lines.push(
      `${strongest.token.symbol} carries the strongest signal (${strongest.token.signal}) — high attention on the data.`,
    );
  } else {
    lines.push(
      `Your top signal is ${strongest.token.symbol} (${strongest.token.signal}, ${band}) — nothing in the bag is running hot right now.`,
    );
  }

  // Flags worth surfacing.
  const thin = holdings.filter((h) => h.token.flags.includes("thin"));
  const fading = holdings.filter((h) => h.token.flags.includes("fading"));
  const hot = holdings.filter((h) => h.token.flags.includes("hot-flow"));
  const flagBits: string[] = [];
  if (hot.length > 0)
    flagBits.push(
      `${hot.map((h) => h.token.symbol).join(", ")} ${hot.length > 1 ? "show" : "shows"} hot flow`,
    );
  if (thin.length > 0)
    flagBits.push(
      `${thin.map((h) => h.token.symbol).join(", ")} ${thin.length > 1 ? "are" : "is"} thin (harder to exit)`,
    );
  if (fading.length > 0)
    flagBits.push(
      `${fading.map((h) => h.token.symbol).join(", ")} ${fading.length > 1 ? "are" : "is"} fading`,
    );
  if (flagBits.length > 0) lines.push(`Flags: ${flagBits.join("; ")}.`);

  // Untracked note.
  if (untracked > 0) {
    lines.push(
      `${untracked} other token${untracked > 1 ? "s" : ""} in this wallet ${untracked > 1 ? "aren't" : "isn't"} tracked by CoinGecko, so ${untracked > 1 ? "they're" : "it's"} invisible here.`,
    );
  }

  return { lines };
}
