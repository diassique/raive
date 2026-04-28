import { z } from "zod";

export type MarketStatus = "draft" | "live" | "resolving" | "settled" | "voided";
export type OracleKind = "pyth" | "switchboard" | "chainlink" | "manual";
export type MarketCategory =
  | "crypto"
  | "macro"
  | "sports"
  | "politics"
  | "culture"
  | "onchain";

export interface Market {
  id: string;
  slug: string;
  question: string;
  category: MarketCategory;
  description: string | null;
  oracleKind: OracleKind;
  oracleFeed: string | null;
  resolutionTime: Date;
  onChainPubkey: string | null;
  status: MarketStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketSnapshot {
  marketId: string;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  participantCount: number;
  impliedYes: number | null;
  updatedAt: Date;
}

export interface MarketWithSnapshot extends Market {
  snapshot: MarketSnapshot | null;
}

export const marketCategorySchema = z.enum([
  "crypto",
  "macro",
  "sports",
  "politics",
  "culture",
  "onchain",
]);

export const oracleKindSchema = z.enum(["pyth", "switchboard", "chainlink", "manual"]);

export const marketStatusSchema = z.enum([
  "draft",
  "live",
  "resolving",
  "settled",
  "voided",
]);

export const listMarketsQuery = z.object({
  status: marketStatusSchema.optional(),
  category: marketCategorySchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListMarketsQuery = z.infer<typeof listMarketsQuery>;

export const createMarketInput = z.object({
  slug: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "slug must be lowercase kebab-case"),
  question: z.string().min(8).max(500),
  category: marketCategorySchema,
  description: z.string().max(4000).optional(),
  oracleKind: oracleKindSchema,
  oracleFeed: z.string().max(120).optional(),
  resolutionTime: z.string().datetime({ offset: true }),
});
export type CreateMarketInput = z.infer<typeof createMarketInput>;
