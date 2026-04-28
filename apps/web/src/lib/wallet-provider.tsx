"use client";

import { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { SOLANA_RPC_URL } from "./api";

/**
 * Wraps the app with Solana Wallet Adapter context.
 *
 * We pass an empty `wallets` array — Phantom, Solflare, Backpack, and any other
 * Wallet-Standard-compliant browser extension are auto-discovered. No explicit
 * adapter packages needed for the standard set.
 */
export function SolanaWalletProvider({ children }: { children: React.ReactNode }) {
  const endpoint = useMemo(() => SOLANA_RPC_URL, []);
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={[]} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
