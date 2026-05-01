import { z } from "zod";
import type { MarketCategory, MarketStatus } from "./market";

export type BetSide = "yes" | "no";

export interface PlacedBet {
  id: string;
  marketId: string;
  bettorAddress: string;
  side: BetSide;
  amountLamports: bigint;
  txSignature: string;
  betPda: string;
  placedAt: Date;
  redeemedAt: Date | null;
  payoutLamports: bigint | null;
  redemptionTxSignature: string | null;
}

/** Bet enriched with the catalog fields needed to render a row in /portfolio. */
export interface PlacedBetWithMarket extends PlacedBet {
  market: {
    slug: string;
    question: string;
    category: MarketCategory;
    resolutionTime: Date;
    status: MarketStatus;
    onChainPubkey: string | null;
  };
}

/* ─────────────────────────────────────────────── inputs */

// Solana ed25519 signatures are 64 bytes encoded base58, 87–88 chars typical.
const txSignatureSchema = z
  .string()
  .min(43)
  .max(100)
  .regex(/^[1-9A-HJ-NP-Za-km-z]+$/, "must be base58");

// PublicKey base58: 32–44 chars, base58 alphabet.
const pubkeyBase58 = z
  .string()
  .min(32)
  .max(64)
  .regex(/^[1-9A-HJ-NP-Za-km-z]+$/, "must be base58");

export const recordBetInput = z.object({
  txSignature: txSignatureSchema,
  betPda: pubkeyBase58,
});
export type RecordBetInput = z.infer<typeof recordBetInput>;

export const setOnChainPubkeyInput = z.object({
  onChainPubkey: pubkeyBase58,
});
export type SetOnChainPubkeyInput = z.infer<typeof setOnChainPubkeyInput>;
