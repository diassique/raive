"use client";

import { useMemo } from "react";
import * as anchor from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { sha256 } from "@noble/hashes/sha2.js";
import idl from "./raive-idl.json";
import type { Raive } from "./raive-types";

// Anchor's exports land on `.default` under some bundler/ESM combos. Try both.
const a = (anchor as unknown as { default?: typeof anchor }).default ?? anchor;
const { AnchorProvider, Program } = a;

export const RAIVE_PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_RAIVE_PROGRAM_ID ?? idl.address,
);

/** Typed `Program<Raive>` once a wallet can sign; `null` while disconnected. */
export function useRaiveProgram(): InstanceType<typeof Program<Raive>> | null {
  const { connection } = useConnection();
  const wallet = useWallet();

  return useMemo(() => {
    if (!wallet.publicKey || !wallet.signTransaction || !wallet.signAllTransactions) {
      return null;
    }
    const provider = new AnchorProvider(
      connection,
      {
        publicKey: wallet.publicKey,
        signTransaction: wallet.signTransaction,
        signAllTransactions: wallet.signAllTransactions,
      },
      { commitment: "confirmed" },
    );
    return new Program<Raive>(idl as unknown as Raive, provider);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    connection,
    wallet.publicKey?.toBase58(),
    !!wallet.signTransaction,
    !!wallet.signAllTransactions,
  ]);
}

// PDA helpers — seed layout MUST match `programs/raive/src/state.rs` exactly.

export function questionHash(text: string): Uint8Array {
  return sha256(new TextEncoder().encode(text));
}

export function marketPda(qHash: Uint8Array): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("market"), qHash],
    RAIVE_PROGRAM_ID,
  );
}

export function vaultAuthorityPda(market: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault"), market.toBuffer()],
    RAIVE_PROGRAM_ID,
  );
}

export function betPda(
  market: PublicKey,
  bettor: PublicKey,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("bet"), market.toBuffer(), bettor.toBuffer()],
    RAIVE_PROGRAM_ID,
  );
}
