/**
 * Plain-language "reads" for Cauda, in English or Spanish.
 *
 * These turn the deterministic signals into a sentence or two a human can
 * skim. They DESCRIBE the current state of the public data — they never tell
 * anyone to buy, sell, or hold. Every read is a data point to consider, not
 * a recommendation. Same ethos as the rest of the app: structure over the
 * raw numbers, no prediction, no advice.
 *
 * All functions are pure and deterministic: given the same ScoredToken(s)
 * and language they always return the same text. No model calls, no
 * randomness.
 */

import type { ScoredToken } from "./scoring";
import { fmtUsdCompact, fmtRatio, fmtPct } from "./format";

export type Lang = "en" | "es";

const TIER_WORD: Record<Lang, Record<ScoredToken["tier"], string>> = {
  en: {
    major: "a major",
    mid: "a mid-cap",
    tail: "a long-tail",
    micro: "a micro-cap",
  },
  es: {
    major: "un token grande",
    mid: "un token mid-cap",
    tail: "un token de cola larga",
    micro: "un token micro-cap",
  },
};

/** Signal band label, aligned with the meter's 0–100 scale. */
function signalBand(signal: number): "high" | "medium" | "low" {
  if (signal >= 66) return "high";
  if (signal >= 40) return "medium";
  return "low";
}

const BAND_WORD: Record<Lang, Record<"high" | "medium" | "low", string>> = {
  en: { high: "high", medium: "medium", low: "low" },
  es: { high: "alta", medium: "media", low: "baja" },
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** How the token is moving right now, in words. */
function momentumPhrase(t: ScoredToken, lang: Lang): string {
  const c24 = t.change24h ?? 0;
  const c7 = t.change7d ?? 0;
  if (lang === "es") {
    if (c24 >= 8) return "subiendo fuerte hoy";
    if (c24 >= 2) return "en verde hoy";
    if (c24 <= -8) return "cayendo hoy";
    if (c24 <= -2) return "en rojo hoy";
    if (c7 >= 5) return "plano hoy tras una semana positiva";
    if (c7 <= -5) return "plano hoy tras una semana floja";
    return "más o menos plano hoy";
  }
  if (c24 >= 8) return "climbing hard today";
  if (c24 >= 2) return "green today";
  if (c24 <= -8) return "selling off today";
  if (c24 <= -2) return "red today";
  if (c7 >= 5) return "flat today after a positive week";
  if (c7 <= -5) return "flat today after a soft week";
  return "roughly flat today";
}

/** Describe the token's attention/flow in plain terms (self-contained clause). */
function flowPhrase(t: ScoredToken, lang: Lang): string | null {
  const f = t.flowRatio;
  if (f === null) return null;
  if (lang === "es") {
    if (f >= 1)
      return `su volumen rivaliza con todo su market cap (${fmtRatio(f)}) — ruptura o wash/churn, para mirar de cerca`;
    if (f >= 0.3)
      return `su rotación se ve sana (${fmtRatio(f)}) — trading real, fácil entrar y salir`;
    if (f >= 0.08)
      return `su rotación es moderada (${fmtRatio(f)}) — líquido pero sin mucho movimiento`;
    return `su rotación es ligera (${fmtRatio(f)}) — libro tranquilo`;
  }
  if (f >= 1)
    return `its volume is rivalling its whole market cap (${fmtRatio(f)}) — a breakout or wash/churn, worth a closer look`;
  if (f >= 0.3)
    return `its turnover looks healthy (${fmtRatio(f)}) — real trading, easy to move in and out`;
  if (f >= 0.08)
    return `its turnover is modest (${fmtRatio(f)}) — liquid but not especially busy`;
  return `its turnover is light (${fmtRatio(f)}) — quiet book`;
}

/** Translate raw flags to a human clause. */
function flagPhrase(t: ScoredToken, lang: Lang): string | null {
  const parts: string[] = [];
  const dict =
    lang === "es"
      ? {
          thin: "liquidez delgada (más difícil salir limpio)",
          "hot-flow": "flujo inusualmente alto",
          fading: "apagándose — a la baja en la semana con flujo débil",
          waking: "despertando — momentum naciendo desde abajo",
          "near-ath": "operando cerca de su máximo histórico",
          "deep-discount": "muy por debajo de su máximo histórico",
        }
      : {
          thin: "thin liquidity (harder to exit cleanly)",
          "hot-flow": "unusually hot flow",
          fading: "fading — down on the week with weak flow",
          waking: "waking up — momentum building off a low",
          "near-ath": "trading near its all-time high",
          "deep-discount": "sitting far below its all-time high",
        };
  (["thin", "hot-flow", "fading", "waking", "near-ath", "deep-discount"] as const).forEach(
    (f) => {
      if (t.flags.includes(f)) parts.push(dict[f]);
    },
  );
  if (parts.length === 0) return null;
  return parts.join("; ");
}

/**
 * A one-to-three sentence read of a single token, for the detail drawer.
 * Describes tier, momentum, flow, flags, and where its signal sits.
 */
export function readToken(t: ScoredToken, lang: Lang = "en"): string {
  const band = signalBand(t.signal);
  const tier = TIER_WORD[lang][t.tier];
  const sentences: string[] = [];

  if (lang === "es") {
    sentences.push(
      `${t.symbol} es ${tier} (cap ${fmtUsdCompact(t.marketCap)}), ${momentumPhrase(t, lang)}.`,
    );
    const flow = flowPhrase(t, lang);
    const flags = flagPhrase(t, lang);
    if (flow && flags) sentences.push(`${cap(flow)}. También: ${flags}.`);
    else if (flow) sentences.push(`${cap(flow)}.`);
    else if (flags) sentences.push(`Señales: ${flags}.`);
    sentences.push(
      band === "high"
        ? `Su señal es alta (${t.signal}): los datos muestran fuerte atención y momentum ahora.`
        : band === "medium"
          ? `Su señal es media (${t.signal}): se mueve con algo de sustancia, pero sin euforia.`
          : `Su señal es baja (${t.signal}): tranquilo o a la deriva según los datos actuales.`,
    );
    return sentences.join(" ");
  }

  sentences.push(
    `${t.symbol} is ${tier} token (${fmtUsdCompact(t.marketCap)} cap), ${momentumPhrase(t, lang)}.`,
  );
  const flow = flowPhrase(t, lang);
  const flags = flagPhrase(t, lang);
  if (flow && flags) sentences.push(`${cap(flow)}. Also showing: ${flags}.`);
  else if (flow) sentences.push(`${cap(flow)}.`);
  else if (flags) sentences.push(`Flags: ${flags}.`);
  sentences.push(
    band === "high"
      ? `Its signal is high (${t.signal}): the data shows strong attention and momentum right now.`
      : band === "medium"
        ? `Its signal is medium (${t.signal}): moving with some substance, but no blow-off.`
        : `Its signal is low (${t.signal}): quiet or drifting on the current data.`,
  );
  return sentences.join(" ");
}

export type ChainRisk = "ok" | "caution";

/** Why the verdict landed where it did — drives the explanatory text, not the flag color. */
export type ChainReason = "clean" | "authority" | "concentration" | "bridged";

export interface ChainVerdict {
  level: ChainRisk;
  /** True when an open authority is almost certainly a bridge, not a rug. */
  bridged: boolean;
  reason: ChainReason;
}

/** A large global market cap with an open authority is a bridge tell. */
const BRIDGED_CAP = 500_000_000;

/** CoinGecko names its bridged/wrapped assets explicitly. */
function nameSaysBridged(name: string | null | undefined): boolean {
  if (!name) return false;
  return /\b(bridged|wormhole|wrapped|portal|allbridge)\b/i.test(name);
}

/**
 * On-chain verdict, two levels only: ok (green) or caution (amber). We never
 * paint a token red — an open authority or heavy concentration is surfaced as
 * caution with a plain-language reason, so a legitimate project is never
 * labelled a "rug". `reason` carries the detail (open authority, concentrated
 * ownership, or a bridged/wrapped asset) for the text; the flag stays amber.
 *
 * Open mint or freeze authority is a known rug vector, so it's a caution —
 * unless the asset is a bridged / wrapped version of an established token
 * (name says so, e.g. "Wormhole Bridged HYPE", or the global cap is large),
 * where the open authority is almost certainly the bridge, not a scam. Clean
 * authorities but very concentrated ownership is also a caution (thin float /
 * dump risk). Otherwise ok.
 */
export function chainVerdict(
  mintAuthorityRenounced: boolean,
  freezeAuthorityNone: boolean,
  top10Pct: number | null | undefined,
  marketCap: number | null | undefined,
  name?: string | null,
): ChainVerdict {
  const openAuthority = !mintAuthorityRenounced || !freezeAuthorityNone;
  if (openAuthority) {
    const likelyBridged =
      nameSaysBridged(name) ||
      (typeof marketCap === "number" && marketCap >= BRIDGED_CAP);
    return likelyBridged
      ? { level: "caution", bridged: true, reason: "bridged" }
      : { level: "caution", bridged: false, reason: "authority" };
  }
  if (typeof top10Pct === "number" && top10Pct >= 0.85)
    return { level: "caution", bridged: false, reason: "concentration" };
  return { level: "ok", bridged: false, reason: "clean" };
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
  lang: Lang = "en",
): HoldingsRead {
  const es = lang === "es";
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
    const sym = top.token.symbol;
    if (valued.length === 1) {
      lines.push(
        es
          ? `Todo tu valor rastreado está en ${sym} — una posición de un solo token.`
          : `All of your tracked value sits in ${sym} — a single-token position.`,
      );
    } else if (share >= 50) {
      lines.push(
        es
          ? `Muy concentrada: ${sym} es ~${share}% de tu valor rastreado, así que mueve toda la bolsa.`
          : `Heavily concentrated: ${sym} is about ${share}% of your tracked value, so it swings the whole bag.`,
      );
    } else if (share >= 30) {
      lines.push(
        es
          ? `${sym} es tu posición más grande (~${share}% del valor rastreado).`
          : `${sym} is your largest position (~${share}% of tracked value).`,
      );
    } else {
      lines.push(
        es
          ? `Bastante repartida — tu posición más grande, ${sym}, es ~${share}% del valor rastreado.`
          : `Fairly spread out — your largest position, ${sym}, is ~${share}% of tracked value.`,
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
    if (up > 0 && down === 0)
      lines.push(es ? `Las ${up} están en verde en 24h.` : `All ${up} are green on 24h.`);
    else if (down > 0 && up === 0)
      lines.push(es ? `Las ${down} están en rojo en 24h.` : `All ${down} are red on 24h.`);
    else
      lines.push(
        es ? `${up} suben, ${down} bajan en 24h.` : `${up} up, ${down} down on 24h.`,
      );
  }

  // Strongest signal in the bag.
  const strongest = holdings.reduce((a, b) =>
    b.token.signal > a.token.signal ? b : a,
  );
  const band = signalBand(strongest.token.signal);
  const sSym = strongest.token.symbol;
  const sSig = strongest.token.signal;
  if (band === "high") {
    lines.push(
      es
        ? `${sSym} lleva la señal más fuerte (${sSig}) — alta atención en los datos.`
        : `${sSym} carries the strongest signal (${sSig}) — high attention on the data.`,
    );
  } else {
    lines.push(
      es
        ? `Tu mejor señal es ${sSym} (${sSig}, ${BAND_WORD.es[band]}) — nada en la bolsa está caliente ahora.`
        : `Your top signal is ${sSym} (${sSig}, ${band}) — nothing in the bag is running hot right now.`,
    );
  }

  // Flags worth surfacing.
  const thin = holdings.filter((h) => h.token.flags.includes("thin"));
  const fading = holdings.filter((h) => h.token.flags.includes("fading"));
  const hot = holdings.filter((h) => h.token.flags.includes("hot-flow"));
  const flagBits: string[] = [];
  if (hot.length > 0) {
    const syms = hot.map((h) => h.token.symbol).join(", ");
    flagBits.push(
      es
        ? `${syms} ${hot.length > 1 ? "muestran" : "muestra"} flujo alto`
        : `${syms} ${hot.length > 1 ? "show" : "shows"} hot flow`,
    );
  }
  if (thin.length > 0) {
    const syms = thin.map((h) => h.token.symbol).join(", ");
    flagBits.push(
      es
        ? `${syms} ${thin.length > 1 ? "son delgados" : "es delgado"} (más difícil salir)`
        : `${syms} ${thin.length > 1 ? "are" : "is"} thin (harder to exit)`,
    );
  }
  if (fading.length > 0) {
    const syms = fading.map((h) => h.token.symbol).join(", ");
    flagBits.push(
      es
        ? `${syms} se ${fading.length > 1 ? "están" : "está"} apagando`
        : `${syms} ${fading.length > 1 ? "are" : "is"} fading`,
    );
  }
  if (flagBits.length > 0)
    lines.push(`${es ? "Señales" : "Flags"}: ${flagBits.join("; ")}.`);

  // Untracked note.
  if (untracked > 0) {
    lines.push(
      es
        ? `${untracked} otro${untracked > 1 ? "s" : ""} token${untracked > 1 ? "s" : ""} en esta wallet no ${untracked > 1 ? "están rastreados" : "está rastreado"} por CoinGecko, así que ${untracked > 1 ? "son invisibles" : "es invisible"} aquí.`
        : `${untracked} other token${untracked > 1 ? "s" : ""} in this wallet ${untracked > 1 ? "aren't" : "isn't"} tracked by CoinGecko, so ${untracked > 1 ? "they're" : "it's"} invisible here.`,
    );
  }

  return { lines };
}

/**
 * One-line read of the long tail's breadth, set against SOL. Descriptive.
 */
export function readBreadth(
  upShare24h: number,
  medianChange24h: number,
  solChange: number | null,
  lang: Lang = "en",
): string {
  const up = upShare24h;
  const med = medianChange24h;
  let tone: string;
  if (lang === "es") {
    if (up >= 0.6) tone = "Risk-on amplio en la cola";
    else if (up >= 0.45) tone = "Mixto, con sesgo constructivo";
    else if (up >= 0.3) tone = "Defensivo — más rojo que verde";
    else tone = "Risk-off; la cola está sangrando";
    const vsSol =
      solChange !== null
        ? med > solChange
          ? "la cola le gana a SOL"
          : "SOL lidera la cola"
        : "";
    return `${tone}. Movimiento mediano ${fmtPct(med)}${vsSol ? `, ${vsSol}` : ""}.`;
  }
  if (up >= 0.6) tone = "Broad risk-on across the tail";
  else if (up >= 0.45) tone = "Mixed, leaning constructive";
  else if (up >= 0.3) tone = "Defensive — more red than green";
  else tone = "Risk-off; the tail is bleeding";
  const vsSol =
    solChange !== null
      ? med > solChange
        ? "the tail is outrunning SOL"
        : "SOL is leading the tail"
      : "";
  return `${tone}. Median move ${fmtPct(med)}${vsSol ? `, ${vsSol}` : ""}.`;
}
