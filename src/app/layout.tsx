import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cauda — Solana's long tail, scored",
  description:
    "A market terminal for the long tail of the Solana ecosystem. Live CoinGecko data, momentum & flow signals, and breadth from Bitcoin down to the micro-caps.",
  openGraph: {
    title: "Cauda — Solana's long tail, scored",
    description:
      "Live CoinGecko data, momentum & flow signals, and breadth for the Solana long tail.",
    type: "website",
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
