import * as anchor from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  type ConfirmedSignatureInfo,
} from "@solana/web3.js";
import type {
  BetVerifier,
  OnChainBet,
  OnChainMarketState,
} from "@raive/core";

// Anchor's CJS interop quirk — exports may land on `.default` under some
// bundlers (Hono build is ESM, but better safe than sorry).
const a = (anchor as unknown as { default?: typeof anchor }).default ?? anchor;
const { AnchorProvider, Program, Wallet } = a;

/**
 * Solana implementation of the `BetVerifier` port.
 *
 * The web client posts a tx signature + bet PDA after a successful on-chain
 * `place_bet`. We don't trust either — both are public values an attacker can
 * fabricate. This adapter is the source-of-truth re-fetch that proves the bet
 * is real before we persist it.
 */
export class SolanaBetVerifier implements BetVerifier {
  // A throwaway keypair just to satisfy AnchorProvider's read-only signature
  // requirement; we never call `signTransaction` against it.
  private readonly readOnlyWallet: anchor.Wallet;
  private readonly program: anchor.Program;

  constructor(
    private readonly connection: Connection,
    idl: unknown,
    private readonly programId: PublicKey,
  ) {
    this.readOnlyWallet = new Wallet(Keypair.generate());
    const provider = new AnchorProvider(connection, this.readOnlyWallet, {
      commitment: "confirmed",
    });
    this.program = new Program(idl as anchor.Idl, provider);
  }

  async fetchBet(betPda: string): Promise<OnChainBet | null> {
    let pubkey: PublicKey;
    try {
      pubkey = new PublicKey(betPda);
    } catch {
      return null;
    }

    const info = await this.connection.getAccountInfo(pubkey, "confirmed");
    if (!info) return null;
    if (!info.owner.equals(this.programId)) return null;

    try {
      const decoded = (
        this.program.account as {
          bet: { fetch(addr: PublicKey): Promise<RawBet> };
        }
      ).bet.fetch(pubkey);
      const raw = await decoded;
      const sideStr =
        "yes" in raw.side ? ("yes" as const) : ("no" as const);
      return {
        bettor: raw.bettor.toBase58(),
        market: raw.market.toBase58(),
        side: sideStr,
        amount: BigInt(raw.amount.toString()),
        redeemed: raw.redeemed,
      };
    } catch {
      return null;
    }
  }

  async fetchMarket(marketPda: string): Promise<OnChainMarketState | null> {
    let pubkey: PublicKey;
    try {
      pubkey = new PublicKey(marketPda);
    } catch {
      return null;
    }

    try {
      const raw = await (
        this.program.account as {
          market: { fetch(addr: PublicKey): Promise<RawMarket> };
        }
      ).market.fetch(pubkey);
      return {
        yesPool: BigInt(raw.yesPool.toString()),
        noPool: BigInt(raw.noPool.toString()),
        betCount: BigInt(raw.betCount.toString()),
      };
    } catch {
      return null;
    }
  }

  async verifyTxIsPlaceBet(
    txSignature: string,
    betPda: string,
  ): Promise<{ ok: boolean; reason?: string }> {
    let betPdaPk: PublicKey;
    try {
      betPdaPk = new PublicKey(betPda);
    } catch {
      return { ok: false, reason: "invalid bet pda" };
    }

    const tx = await this.connection.getTransaction(txSignature, {
      maxSupportedTransactionVersion: 0,
      commitment: "confirmed",
    });
    if (!tx) return { ok: false, reason: "tx not found" };
    if (tx.meta?.err) {
      return {
        ok: false,
        reason: `tx failed on-chain: ${JSON.stringify(tx.meta.err)}`,
      };
    }

    const accountKeys = tx.transaction.message.getAccountKeys
      ? tx.transaction.message.getAccountKeys().keySegments().flat()
      : (tx.transaction.message as { staticAccountKeys?: PublicKey[] })
          .staticAccountKeys ?? [];

    const programInvoked = accountKeys.some((k) => k.equals(this.programId));
    if (!programInvoked) {
      return { ok: false, reason: "tx does not invoke RAIVE program" };
    }

    const touchesBetPda = accountKeys.some((k) => k.equals(betPdaPk));
    if (!touchesBetPda) {
      return { ok: false, reason: "tx does not touch the claimed bet PDA" };
    }

    return { ok: true };
  }
}

/* ──────────────────── decoded-Anchor-account row shapes ──────────────────── */

interface RawBet {
  market: PublicKey;
  bettor: PublicKey;
  side: { yes: object } | { no: object };
  amount: { toString(): string };
  redeemed: boolean;
}

interface RawMarket {
  yesPool: { toString(): string };
  noPool: { toString(): string };
  betCount: { toString(): string };
}

// Re-export so caller can ignore the raw type machinery
export type { ConfirmedSignatureInfo };
