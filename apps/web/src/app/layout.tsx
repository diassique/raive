// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Dias Mukash

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/lib/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RAIVE — Dark-pool prediction markets on Solana",
  description:
    "The encrypted layer for prediction markets. Bet sizes, sides, and wallets stay shielded from open to settlement. Built on Arcium and Umbra SDK.",
  openGraph: {
    title: "RAIVE — Dark-pool prediction markets on Solana",
    description:
      "Trade outcomes. Leave no trace. The encrypted layer for prediction markets on Solana.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
