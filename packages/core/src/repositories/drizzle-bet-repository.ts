import {
  and,
  bets,
  desc,
  eq,
  gte,
  markets,
  sql,
  type Database,
} from "@raive/db";
import type {
  BetSide,
  MarketCategory,
  MarketStatus,
  PlacedBet,
  PlacedBetWithMarket,
} from "../domain";
import type {
  BetRepository,
  CreateBetData,
  ListBetsByBettorOpts,
} from "./types";

function rowToBet(row: typeof bets.$inferSelect): PlacedBet {
  return {
    id: row.id,
    marketId: row.marketId,
    bettorAddress: row.bettorAddress,
    side: row.side as BetSide,
    amountLamports: row.amountLamports,
    txSignature: row.txSignature,
    betPda: row.betPda,
    placedAt: row.placedAt,
    redeemedAt: row.redeemedAt,
    payoutLamports: row.payoutLamports,
    redemptionTxSignature: row.redemptionTxSignature,
  };
}

export class DrizzleBetRepository implements BetRepository {
  constructor(private readonly db: Database) {}

  async upsertByTxSignature(data: CreateBetData): Promise<PlacedBet> {
    const rows = await this.db
      .insert(bets)
      .values({
        marketId: data.marketId,
        bettorAddress: data.bettorAddress,
        side: data.side,
        amountLamports: data.amountLamports,
        txSignature: data.txSignature,
        betPda: data.betPda,
      })
      // The on-chain bet is the source of truth; if the same tx is reported
      // again (refresh, retry, indexer + UI race), keep the existing row.
      // Drizzle requires a `set` clause to return the existing row, so we
      // re-set bettorAddress to itself (effectively a no-op).
      .onConflictDoUpdate({
        target: bets.txSignature,
        set: { bettorAddress: data.bettorAddress },
      })
      .returning();
    return rowToBet(rows[0]);
  }

  async findByBettor(
    bettorAddress: string,
    opts: ListBetsByBettorOpts,
  ): Promise<PlacedBetWithMarket[]> {
    const rows = await this.db
      .select()
      .from(bets)
      .innerJoin(markets, eq(markets.id, bets.marketId))
      .where(eq(bets.bettorAddress, bettorAddress))
      .orderBy(desc(bets.placedAt))
      .limit(opts.limit)
      .offset(opts.offset);

    return rows.map((row) => ({
      ...rowToBet(row.bets),
      market: {
        slug: row.markets.slug,
        question: row.markets.question,
        category: row.markets.category as MarketCategory,
        resolutionTime: row.markets.resolutionTime,
        status: row.markets.status as MarketStatus,
        onChainPubkey: row.markets.onChainPubkey,
      },
    }));
  }

  async countByMarket(marketId: string): Promise<number> {
    const rows = await this.db
      .select({ count: sql<string>`count(*)::text` })
      .from(bets)
      .where(eq(bets.marketId, marketId));
    return Number(rows[0]?.count ?? 0);
  }

  async sumAmountSince(marketId: string, since: Date): Promise<bigint> {
    const rows = await this.db
      .select({
        // Postgres SUM(bigint) returns numeric; cast to text then BigInt-parse
        // to keep u64 precision.
        sum: sql<string>`coalesce(sum(${bets.amountLamports}), 0)::text`,
      })
      .from(bets)
      .where(and(eq(bets.marketId, marketId), gte(bets.placedAt, since)));
    return BigInt(rows[0]?.sum ?? "0");
  }

  async markRedeemed(
    betPda: string,
    payoutLamports: bigint,
    redemptionTxSignature: string,
  ): Promise<void> {
    await this.db
      .update(bets)
      .set({
        redeemedAt: new Date(),
        payoutLamports,
        redemptionTxSignature,
      })
      .where(eq(bets.betPda, betPda));
  }
}
