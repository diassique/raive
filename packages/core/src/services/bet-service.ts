import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../domain/errors";
import type { PlacedBet, PlacedBetWithMarket } from "../domain/bet";
import type { BetVerifier } from "../ports/bet-verifier";
import type {
  BetRepository,
  MarketRepository,
} from "../repositories/types";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const USDC_DECIMALS = 1_000_000n;

/**
 * Records placed bets off-chain after the on-chain `place_bet` lands.
 *
 * Trust model: never trust client-supplied side/amount/bettor. The client
 * sends `{ tx_signature, bet_pda }`; the service re-fetches the Bet PDA from
 * chain and uses ITS fields as canonical. The tx-signature path is also
 * verified to invoke our program against the claimed bet PDA so an attacker
 * can't backfill bets with a valid signature for an unrelated tx.
 */
export class BetService {
  constructor(
    private readonly bets: BetRepository,
    private readonly markets: MarketRepository,
    private readonly verifier: BetVerifier,
  ) {}

  async record(args: {
    slug: string;
    sessionWallet: string;
    txSignature: string;
    betPda: string;
  }): Promise<PlacedBet> {
    const market = await this.markets.findBySlug(args.slug);
    if (!market) throw new NotFoundError("Market");

    const onChainBet = await this.verifier.fetchBet(args.betPda);
    if (!onChainBet) {
      throw new ValidationError("Bet PDA does not exist on-chain");
    }

    if (onChainBet.bettor !== args.sessionWallet) {
      throw new ForbiddenError(
        "On-chain bet bettor does not match the authenticated wallet",
      );
    }

    // The market PDA inside the Bet account must match what our catalog says.
    // If the catalog hasn't recorded the on-chain pubkey yet (deploy script
    // ran before the schema update), we accept the chain's value as truth.
    if (
      market.onChainPubkey &&
      market.onChainPubkey !== onChainBet.market
    ) {
      throw new ValidationError(
        "Bet's market does not match the market for this slug",
      );
    }

    const txCheck = await this.verifier.verifyTxIsPlaceBet(
      args.txSignature,
      args.betPda,
    );
    if (!txCheck.ok) {
      throw new ValidationError(
        `Tx verification failed: ${txCheck.reason ?? "unknown"}`,
      );
    }

    const placed = await this.bets.upsertByTxSignature({
      marketId: market.id,
      bettorAddress: onChainBet.bettor,
      side: onChainBet.side,
      amountLamports: onChainBet.amount,
      txSignature: args.txSignature,
      betPda: args.betPda,
    });

    // Refresh the market_snapshots row. Best-effort — failure here doesn't
    // invalidate the user's bet, the next bet will catch up.
    void this.refreshSnapshot(market.id, onChainBet.market).catch(() => undefined);

    return placed;
  }

  async listByBettor(
    bettorAddress: string,
    opts: { limit?: number; offset?: number } = {},
  ): Promise<PlacedBetWithMarket[]> {
    return this.bets.findByBettor(bettorAddress, {
      limit: opts.limit ?? 50,
      offset: opts.offset ?? 0,
    });
  }

  /** Recompute and persist the cached aggregate metrics for a market. */
  private async refreshSnapshot(
    marketId: string,
    marketPda: string,
  ): Promise<void> {
    const onChain = await this.verifier.fetchMarket(marketPda);
    if (!onChain) return;

    const totalLamports = onChain.yesPool + onChain.noPool;
    const liquidityUsd =
      Number(totalLamports) / Number(USDC_DECIMALS);

    const since = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);
    const volume24hLamports = await this.bets.sumAmountSince(marketId, since);
    const volume24hUsd =
      Number(volume24hLamports) / Number(USDC_DECIMALS);

    const participantCount = await this.bets.countByMarket(marketId);

    const impliedYes =
      totalLamports === 0n
        ? null
        : Number(onChain.yesPool) / Number(totalLamports);

    await this.markets.upsertSnapshot({
      marketId,
      liquidityUsd,
      volume24hUsd,
      participantCount,
      impliedYes,
      updatedAt: new Date(),
    });
  }
}
