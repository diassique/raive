"use client";

import { AuthProvider } from "./auth-context";
import { SolanaWalletProvider } from "./wallet-provider";

/**
 * App-wide client-side providers. Single component imported by `layout.tsx`
 * so the server-component layout doesn't need to know the `"use client"`
 * details.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SolanaWalletProvider>
      <AuthProvider>{children}</AuthProvider>
    </SolanaWalletProvider>
  );
}
