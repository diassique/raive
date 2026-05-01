import {
  and,
  asc,
  eq,
  markets,
  marketSnapshots,
  type Database,
} from "@raive/db";
import type {
  Market,
  MarketCategory,
  MarketSnapshot,
  MarketStatus,
  MarketWithSnapshot,
  OracleKind,
} from "../domain/market";
import type {
  CreateMarketData,
  ListMarketsFilter,
  MarketRepository,
} from "./types";

function rowToMarket(row: typeof markets.$inferSelect): Market {
  return {
    id: row.id,
    slug: row.slug,
    question: row.question,
    category: row.category as MarketCategory,
    description: row.description,
    oracleKind: row.oracleKind as OracleKind,
    oracleFeed: row.oracleFeed,
    resolutionTime: row.resolutionTime,
    onChainPubkey: row.onChainPubkey,
    status: row.status as MarketStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToSnapshot(row: typeof marketSnapshots.$inferSelect): MarketSnapshot {
  return {
    marketId: row.marketId,
    liquidityUsd: row.liquidityUsd ? Number(row.liquidityUsd) : null,
    volume24hUsd: row.volume24hUsd ? Number(row.volume24hUsd) : null,
    participantCount: row.participantCount,
    impliedYes: row.impliedYes ? Number(row.impliedYes) : null,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleMarketRepository implements MarketRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<MarketWithSnapshot | null> {
    const rows = await this.db
      .select()
      .from(markets)
      .leftJoin(marketSnapshots, eq(marketSnapshots.marketId, markets.id))
      .where(eq(markets.id, id))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      ...rowToMarket(row.markets),
      snapshot: row.market_snapshots ? rowToSnapshot(row.market_snapshots) : null,
    };
  }

  async findBySlug(slug: string): Promise<MarketWithSnapshot | null> {
    const rows = await this.db
      .select()
      .from(markets)
      .leftJoin(marketSnapshots, eq(marketSnapshots.marketId, markets.id))
      .where(eq(markets.slug, slug))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      ...rowToMarket(row.markets),
      snapshot: row.market_snapshots ? rowToSnapshot(row.market_snapshots) : null,
    };
  }

  async list(filter: ListMarketsFilter): Promise<MarketWithSnapshot[]> {
    const conditions = [];
    if (filter.status) conditions.push(eq(markets.status, filter.status));
    if (filter.category) conditions.push(eq(markets.category, filter.category));

    const rows = await this.db
      .select()
      .from(markets)
      .leftJoin(marketSnapshots, eq(marketSnapshots.marketId, markets.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(markets.resolutionTime))
      .limit(filter.limit)
      .offset(filter.offset);

    return rows.map((row) => ({
      ...rowToMarket(row.markets),
      snapshot: row.market_snapshots ? rowToSnapshot(row.market_snapshots) : null,
    }));
  }

  async create(data: CreateMarketData): Promise<Market> {
    const rows = await this.db
      .insert(markets)
      .values({
        slug: data.slug,
        question: data.question,
        category: data.category,
        description: data.description ?? null,
        oracleKind: data.oracleKind,
        oracleFeed: data.oracleFeed ?? null,
        resolutionTime: data.resolutionTime,
      })
      .returning();
    return rowToMarket(rows[0]);
  }

  async setStatus(id: string, status: MarketStatus): Promise<Market> {
    const rows = await this.db
      .update(markets)
      .set({ status, updatedAt: new Date() })
      .where(eq(markets.id, id))
      .returning();
    return rowToMarket(rows[0]);
  }

  async setOnChainPubkey(id: string, onChainPubkey: string): Promise<Market> {
    const rows = await this.db
      .update(markets)
      .set({ onChainPubkey, updatedAt: new Date() })
      .where(eq(markets.id, id))
      .returning();
    return rowToMarket(rows[0]);
  }

  async upsertSnapshot(snapshot: MarketSnapshot): Promise<MarketSnapshot> {
    const rows = await this.db
      .insert(marketSnapshots)
      .values({
        marketId: snapshot.marketId,
        liquidityUsd: snapshot.liquidityUsd?.toString() ?? null,
        volume24hUsd: snapshot.volume24hUsd?.toString() ?? null,
        participantCount: snapshot.participantCount,
        impliedYes: snapshot.impliedYes?.toString() ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: marketSnapshots.marketId,
        set: {
          liquidityUsd: snapshot.liquidityUsd?.toString() ?? null,
          volume24hUsd: snapshot.volume24hUsd?.toString() ?? null,
          participantCount: snapshot.participantCount,
          impliedYes: snapshot.impliedYes?.toString() ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rowToSnapshot(rows[0]);
  }
}
