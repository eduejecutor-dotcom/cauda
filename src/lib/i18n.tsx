"use client";

/**
 * Lightweight bilingual (EN / ES) layer for Cauda.
 *
 * A tiny React context holds the active language, persisted to localStorage.
 * All user-facing copy lives in the two dictionaries below so the whole UI
 * can flip between English and Spanish from the header toggle. Ticker-style
 * codes (flag badges like HOT FLOW, tier codes MID/TAIL/MICRO) stay the same
 * in both languages — they read as crypto shorthand either way.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Flag } from "./scoring";

export type Lang = "en" | "es";

export interface Dict {
  tagline: string;
  live: string;
  tokensLabel: string; // suffix after a count, e.g. "tokens"
  stat: {
    cryptoCap: string;
    solDominance: string;
    ofTotalCap: string;
    sol24h: string;
    benchmark: string;
    tailTracked: string;
    solanaTokens: string;
  };
  quick: {
    all: string;
    highSignal: string;
    hotFlow: string;
    waking: string;
    nearAth: string;
  };
  tier: { majors: string; mid: string; tail: string; micro: string };
  shown: (n: number) => string;
  searchPlaceholder: string;
  cols: {
    token: string;
    volume: string;
    mktCap: string;
    flow: string;
    signal: string;
  };
  tableEmpty: string;
  retrying: string;
  breadth: {
    title: string;
    header: (n: number) => string;
    up: (n: number) => string;
    advancing: (p: number) => string;
    down: (n: number) => string;
    median24h: string;
    median7d: string;
    btc24h: string;
    sol24h: string;
    benchmark: string;
  };
  scanner: {
    title: string;
    readonly: string;
    desc: string;
    placeholder: string;
    scan: string;
    tracked: (tr: number, ot: number) => string;
    none: (other: number) => string;
    readTitle: string;
    readNote: string;
    readDisclaimer: string;
  };
  legend: {
    title: string;
    signal: ReactNode;
    flow: ReactNode;
    tiers: ReactNode;
  };
  drawer: {
    signal: string;
    readTitle: string;
    readNote: string;
    loadingChart: string;
    noChart: string;
    rows: {
      marketCap: string;
      volume24h: string;
      flow: string;
      fdvMcap: string;
      rank: string;
      pulse: string;
      h1: string;
      d7: string;
      fromAth: string;
      fromAtl: string;
    };
    viewOn: (sym: string) => string;
    shareOnX: string;
    shareText: (sym: string, signal: number, verdict: string) => string;
    disclaimer: string;
  };
  chain: {
    title: string;
    note: string;
    mintAuth: string;
    freezeAuth: string;
    renounced: string;
    mintOpen: string;
    freezeNone: string;
    freezePresent: string;
    topHolder: string;
    top10: string;
    poolsNote: string;
    flagOk: string;
    flagCaution: string;
    flagBridged: string;
    okText: string;
    cautionText: string;
    authorityText: string;
    bridgedText: string;
    loading: string;
    unavailable: string;
  };
  flagTips: Record<Flag, string>;
  footer: { dataPrefix: string; tierSuffix: (t: string) => string; nfa: string };
}

const EN: Dict = {
  tagline: "Solana's long tail, scored — from Bitcoin down to the micro-caps.",
  live: "live",
  tokensLabel: "tokens",
  stat: {
    cryptoCap: "Crypto mkt cap",
    solDominance: "SOL dominance",
    ofTotalCap: "of total cap",
    sol24h: "SOL 24h",
    benchmark: "benchmark",
    tailTracked: "Tail tracked",
    solanaTokens: "Solana tokens",
  },
  quick: {
    all: "All",
    highSignal: "High signal",
    hotFlow: "Hot flow",
    waking: "Waking",
    nearAth: "Near ATH",
  },
  tier: { majors: "Majors", mid: "Mid", tail: "Tail", micro: "Micro" },
  shown: (n) => `${n} shown`,
  searchPlaceholder: "Search token…",
  cols: {
    token: "Token",
    volume: "Volume",
    mktCap: "Mkt cap",
    flow: "Flow",
    signal: "Signal",
  },
  tableEmpty: "No tokens match these filters.",
  retrying: "Retrying automatically…",
  breadth: {
    title: "Tail breadth",
    header: (n) => `24h · ${n} tokens`,
    up: (n) => `${n} up`,
    advancing: (p) => `${p}% advancing`,
    down: (n) => `${n} down`,
    median24h: "Median 24h",
    median7d: "Median 7d",
    btc24h: "BTC 24h",
    sol24h: "SOL 24h",
    benchmark: "benchmark",
  },
  scanner: {
    title: "Score my bags",
    readonly: "read-only",
    desc: "Paste a Solana address. We read its SPL balances on-chain and score the tracked tail tokens it holds. Nothing is signed or sent.",
    placeholder: "Solana wallet address",
    scan: "Scan",
    tracked: (tr, ot) => `${tr} tracked · ${ot} other`,
    none: (other) =>
      `No tracked Solana-tail tokens in this wallet${
        other > 0
          ? ` (${other} other token${other > 1 ? "s" : ""} not in scope).`
          : "."
      }`,
    readTitle: "The read",
    readNote: "· a data point, not a call",
    readDisclaimer:
      "A plain-language summary of the public data on these tokens. Describes their current state only — not financial advice or a suggestion to act.",
  },
  legend: {
    title: "How to read it",
    signal: (
      <>
        <span className="text-amber">Signal</span> — a 0–100 blend of momentum
        and healthy turnover, with illiquid books penalised. A discovery aid,
        not a rating.
      </>
    ),
    flow: (
      <>
        <span className="text-ink">Flow</span> — 24h volume ÷ market cap. Above
        1× (amber) means volume rivals the whole cap: breakout or churn.
      </>
    ),
    tiers: (
      <>
        <span className="num text-violet">MID</span> /{" "}
        <span className="num text-amber">TAIL</span> /{" "}
        <span className="num text-down">MICRO</span> — size tiers below the
        majors.
      </>
    ),
  },
  drawer: {
    signal: "Long-tail signal",
    readTitle: "The read",
    readNote: "· a data point, not a call",
    loadingChart: "loading chart…",
    noChart: "no chart data",
    rows: {
      marketCap: "Market cap",
      volume24h: "24h volume",
      flow: "Flow (vol/mcap)",
      fdvMcap: "FDV / mcap",
      rank: "Rank",
      pulse: "Pulse",
      h1: "1h",
      d7: "7d",
      fromAth: "From ATH",
      fromAtl: "From ATL",
    },
    viewOn: (sym) => `View ${sym} on CoinGecko →`,
    shareOnX: "Share on X",
    shareText: (sym, signal, verdict) =>
      `$${sym} on Cauda · signal ${signal}/100${verdict}. Solana's long tail, scored, with an on-chain rug check 👇 #Solana`,
    disclaimer:
      "Signals are deterministic math over public CoinGecko fields, for discovery only. Not financial advice.",
  },
  chain: {
    title: "Chain check",
    note: "· read live from Solana",
    mintAuth: "Mint authority",
    freezeAuth: "Freeze authority",
    renounced: "Renounced",
    mintOpen: "Open — more supply can be minted",
    freezeNone: "None",
    freezePresent: "Present — balances can be frozen",
    topHolder: "Top holder",
    top10: "Top 10",
    poolsNote: "includes liquidity pools & exchanges",
    flagOk: "OK",
    flagCaution: "Caution",
    flagBridged: "Bridged asset",
    okText: "No mint or freeze authority, ownership not overly concentrated — the classic rug vectors are closed.",
    cautionText: "Authorities are clean, but ownership is highly concentrated — thin float, dump risk.",
    authorityText: "An open authority (mint or freeze) is a factor worth checking — it can be a legitimate design choice (bridges, upgradable tokens) or a rug vector. Verify the project before acting.",
    bridgedText: "This looks like a bridged / wrapped version of an established asset — the open authority is almost certainly the bridge, not a malicious issuer. Still, verify the token's origin.",
    loading: "reading the chain…",
    unavailable: "On-chain data unavailable for this token.",
  },
  flagTips: {
    "hot-flow":
      "24h volume rivals or exceeds market cap — a breakout, or churn. Look before you leap.",
    thin: "Very low absolute volume — illiquid and easy to move.",
    fading: "Down over 7d with weak turnover.",
    waking: "Momentum building off a low base.",
    "near-ath": "Trading within ~15% of its all-time high.",
    "deep-discount": "More than 85% below its all-time high.",
  },
  footer: {
    dataPrefix: "Data by",
    tierSuffix: (t) =>
      `${t} tier. Built for the CoinGecko × Superteam Long Tail hackathon.`,
    nfa: "Not financial advice.",
  },
};

const ES: Dict = {
  tagline:
    "La cola larga de Solana, puntuada — desde Bitcoin hasta las micro-caps.",
  live: "en vivo",
  tokensLabel: "tokens",
  stat: {
    cryptoCap: "Cap. total cripto",
    solDominance: "Dominancia SOL",
    ofTotalCap: "del total",
    sol24h: "SOL 24h",
    benchmark: "referencia",
    tailTracked: "Cola rastreada",
    solanaTokens: "tokens de Solana",
  },
  quick: {
    all: "Todos",
    highSignal: "Señal alta",
    hotFlow: "Flujo alto",
    waking: "Despertando",
    nearAth: "Cerca de ATH",
  },
  tier: { majors: "Grandes", mid: "Medios", tail: "Cola", micro: "Micro" },
  shown: (n) => `${n} visibles`,
  searchPlaceholder: "Buscar token…",
  cols: {
    token: "Token",
    volume: "Volumen",
    mktCap: "Cap.",
    flow: "Flujo",
    signal: "Señal",
  },
  tableEmpty: "Ningún token calza con estos filtros.",
  retrying: "Reintentando automáticamente…",
  breadth: {
    title: "Amplitud de la cola",
    header: (n) => `24h · ${n} tokens`,
    up: (n) => `${n} suben`,
    advancing: (p) => `${p}% al alza`,
    down: (n) => `${n} bajan`,
    median24h: "Mediana 24h",
    median7d: "Mediana 7d",
    btc24h: "BTC 24h",
    sol24h: "SOL 24h",
    benchmark: "referencia",
  },
  scanner: {
    title: "Puntúa mis bolsas",
    readonly: "solo lectura",
    desc: "Pega una dirección de Solana. Leemos sus balances SPL on-chain y puntuamos los tokens de la cola que tiene. No se firma ni se envía nada.",
    placeholder: "Dirección de wallet Solana",
    scan: "Escanear",
    tracked: (tr, ot) => `${tr} rastreados · ${ot} otros`,
    none: (other) =>
      `No hay tokens de la cola de Solana rastreados en esta wallet${
        other > 0
          ? ` (${other} otro${other > 1 ? "s" : ""} token${
              other > 1 ? "s" : ""
            } fuera de alcance).`
          : "."
      }`,
    readTitle: "La lectura",
    readNote: "· un dato a considerar, no una recomendación",
    readDisclaimer:
      "Un resumen en lenguaje simple de los datos públicos de estos tokens. Describe solo su estado actual — no es consejo financiero ni una sugerencia de actuar.",
  },
  legend: {
    title: "Cómo leerlo",
    signal: (
      <>
        <span className="text-amber">Señal</span> — una mezcla 0–100 de momentum
        y rotación sana, penalizando los libros ilíquidos. Una ayuda para
        descubrir, no una calificación.
      </>
    ),
    flow: (
      <>
        <span className="text-ink">Flujo</span> — volumen 24h ÷ market cap. Sobre
        1× (ámbar) significa que el volumen rivaliza con todo el cap: ruptura o
        churn.
      </>
    ),
    tiers: (
      <>
        <span className="num text-violet">MID</span> /{" "}
        <span className="num text-amber">TAIL</span> /{" "}
        <span className="num text-down">MICRO</span> — tramos de tamaño bajo los
        grandes.
      </>
    ),
  },
  drawer: {
    signal: "Señal de cola larga",
    readTitle: "La lectura",
    readNote: "· un dato a considerar, no una recomendación",
    loadingChart: "cargando gráfico…",
    noChart: "sin datos de gráfico",
    rows: {
      marketCap: "Market cap",
      volume24h: "Volumen 24h",
      flow: "Flujo (vol/cap)",
      fdvMcap: "FDV / cap",
      rank: "Rank",
      pulse: "Pulse",
      h1: "1h",
      d7: "7d",
      fromAth: "Desde ATH",
      fromAtl: "Desde ATL",
    },
    viewOn: (sym) => `Ver ${sym} en CoinGecko →`,
    shareOnX: "Compartir en X",
    shareText: (sym, signal, verdict) =>
      `$${sym} en Cauda · señal ${signal}/100${verdict}. La cola larga de Solana, puntuada, con chequeo on-chain anti-rug 👇 #Solana`,
    disclaimer:
      "Las señales son matemática determinista sobre datos públicos de CoinGecko, solo para descubrir. No es consejo financiero.",
  },
  chain: {
    title: "Chequeo on-chain",
    note: "· leído en vivo de Solana",
    mintAuth: "Autoridad de mint",
    freezeAuth: "Autoridad de freeze",
    renounced: "Renunciada",
    mintOpen: "Abierta — pueden emitir más supply",
    freezeNone: "Ninguna",
    freezePresent: "Presente — pueden congelar balances",
    topHolder: "Mayor holder",
    top10: "Top 10",
    poolsNote: "incluye pools de liquidez y exchanges",
    flagOk: "OK",
    flagCaution: "Precaución",
    flagBridged: "Activo bridgeado",
    okText: "Sin autoridad de mint ni freeze, y sin concentración excesiva — los vectores clásicos de rug están cerrados.",
    cautionText: "Las autoridades están limpias, pero la propiedad está muy concentrada — float delgado, riesgo de dump.",
    authorityText: "Una autoridad abierta (mint o freeze) es un factor a revisar — puede ser una decisión de diseño legítima (puentes, tokens actualizables) o un vector de rug. Verifica el proyecto antes de actuar.",
    bridgedText: "Esto parece una versión bridgeada / wrapped de un activo establecido — la autoridad abierta casi seguro es el puente, no un emisor malicioso. Igual, verifica el origen del token.",
    loading: "leyendo la cadena…",
    unavailable: "Datos on-chain no disponibles para este token.",
  },
  flagTips: {
    "hot-flow":
      "El volumen 24h rivaliza o supera al market cap — ruptura o churn. Mira antes de saltar.",
    thin: "Volumen absoluto muy bajo — ilíquido y fácil de mover.",
    fading: "A la baja en 7d con rotación débil.",
    waking: "Momentum naciendo desde una base baja.",
    "near-ath": "Opera dentro de ~15% de su máximo histórico.",
    "deep-discount": "Más de 85% bajo su máximo histórico.",
  },
  footer: {
    dataPrefix: "Data by",
    tierSuffix: (t) =>
      `tier ${t}. Hecho para el hackathon Long Tail de CoinGecko × Superteam.`,
    nfa: "No es consejo financiero.",
  },
};

const DICTS: Record<Lang, Dict> = { en: EN, es: ES };

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}

const Ctx = createContext<LangCtx>({
  lang: "en",
  setLang: () => {},
  t: EN,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const s = localStorage.getItem("cauda-lang");
      if (s === "es" || s === "en") setLangState(s);
    } catch {
      /* ignore */
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("cauda-lang", l);
    } catch {
      /* ignore */
    }
  };

  return (
    <Ctx.Provider value={{ lang, setLang, t: DICTS[lang] }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLang(): LangCtx {
  return useContext(Ctx);
}

/** Small EN/ES segmented toggle for the header. */
export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="flex items-center gap-0.5 rounded-full border border-line p-0.5 text-[10px]">
      {(["en", "es"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`num rounded-full px-1.5 py-0.5 uppercase transition ${
            lang === l
              ? "bg-amber/15 text-amber"
              : "text-ink-faint hover:text-ink-dim"
          }`}
          aria-pressed={lang === l}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
