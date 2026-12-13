import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://cauda-plum.vercel.app"),
  title: "Cauda — Solana's long tail, scored",
  description:
    "A market terminal for the long tail of the Solana ecosystem. Live CoinGecko data, momentum & flow signals, and an on-chain rug check — from Bitcoin down to the micro-caps.",
  openGraph: {
    title: "Cauda — Solana's long tail, scored",
    description:
      "Live CoinGecko data, momentum & flow signals, and an on-chain rug check for the Solana long tail.",
    type: "website",
    siteName: "Cauda",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cauda — Solana's long tail, scored",
    description:
      "Live CoinGecko data, momentum & flow signals, and an on-chain rug check for the Solana long tail.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} ${GeistMono.variable}`}>
        {children}
      </body>
    </html>
  );
}
