import type { BetSide } from "../domain/bet";

/** On-chain Bet account fields we consume server-side. */
export interface OnChainBet {
  bettor: string;
  market: string;
  side: BetSide;
  amount: bigint;
  redeemed: boolean;
}

/** On-chain Market account fields we consume server-side for snapshots. */
export interface OnChainMarketState {
  yesPool: bigint;
  noPool: bigint;
  betCount: bigint;
}

export interface BetVerifier {
  /**
   * Fetch and decode a Bet PDA from chain. Returns null if account does not
   * exist or is not owned by the RAIVE program.
   */
  fetchBet(betPda: string): Promise<OnChainBet | null>;

  /**
   * Fetch and decode a Market account from chain. Returns null if missing.
   * Used to refresh `market_snapshots` after a bet is recorded.
   */
  fetchMarket(marketPda: string): Promise<OnChainMarketState | null>;

  /**
   * Verify that the given tx signature exists, succeeded, invoked the RAIVE
   * program, and touched the given bet PDA. Belt-and-braces against a client
   * fabricating a tx hash for a bet that was never actually submitted.
   */
  verifyTxIsPlaceBet(
    txSignature: string,
    betPda: string,
  ): Promise<{ ok: boolean; reason?: string }>;
}
