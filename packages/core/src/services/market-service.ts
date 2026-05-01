import {
  createMarketInput,
  listMarketsQuery,
  type CreateMarketInput,
  type ListMarketsQuery,
  type MarketSnapshot,
  type MarketStatus,
  type MarketWithSnapshot,
} from "../domain/market";
import { ConflictError, NotFoundError, ValidationError } from "../domain/errors";
import type { MarketRepository } from "../repositories/types";

export class MarketService {
  constructor(private readonly markets: MarketRepository) {}

  async list(rawQuery: unknown): Promise<MarketWithSnapshot[]> {
    const query = parse(listMarketsQuery, rawQuery) as ListMarketsQuery;
    return this.markets.list({
      status: query.status,
      category: query.category,
      limit: query.limit,
      offset: query.offset,
    });
  }

  async getBySlug(slug: string): Promise<MarketWithSnapshot> {
    const market = await this.markets.findBySlug(slug);
    if (!market) throw new NotFoundError("Market");
    return market;
  }

  async getById(id: string): Promise<MarketWithSnapshot> {
    const market = await this.markets.findById(id);
    if (!market) throw new NotFoundError("Market");
    return market;
  }

  async createDraft(rawInput: unknown): Promise<MarketWithSnapshot> {
    const input = parse(createMarketInput, rawInput) as CreateMarketInput;

    const existing = await this.markets.findBySlug(input.slug);
    if (existing) throw new ConflictError(`Market slug "${input.slug}" already exists`);

    const resolutionTime = new Date(input.resolutionTime);
    if (Number.isNaN(resolutionTime.getTime())) {
      throw new ValidationError("resolutionTime is not a valid date");
    }
    if (resolutionTime.getTime() < Date.now()) {
      throw new ValidationError("resolutionTime must be in the future");
    }

    await this.markets.create({
      slug: input.slug,
      question: input.question,
      category: input.category,
      description: input.description ?? null,
      oracleKind: input.oracleKind,
      oracleFeed: input.oracleFeed ?? null,
      resolutionTime,
    });

    return this.getBySlug(input.slug);
  }

  async setStatus(id: string, status: MarketStatus): Promise<MarketWithSnapshot> {
    const existing = await this.markets.findById(id);
    if (!existing) throw new NotFoundError("Market");
    await this.markets.setStatus(id, status);
    return this.getById(id);
  }

  async setOnChainPubkey(
    slug: string,
    onChainPubkey: string,
  ): Promise<MarketWithSnapshot> {
    const existing = await this.markets.findBySlug(slug);
    if (!existing) throw new NotFoundError("Market");
    await this.markets.setOnChainPubkey(existing.id, onChainPubkey);
    return this.getBySlug(slug);
  }

  async updateSnapshot(snapshot: MarketSnapshot): Promise<MarketSnapshot> {
    return this.markets.upsertSnapshot(snapshot);
  }
}

function parse<T>(schema: { parse: (v: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (err) {
    if (err instanceof Error) {
      throw new ValidationError(err.message);
    }
    throw err;
  }
}
