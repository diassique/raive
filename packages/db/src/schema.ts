import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// Curated catalog. Authoritative pool/outcome state lives in the Anchor
// program; this table is the indexable mirror for the API and UI.
export const markets = pgTable(
  "markets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    question: text("question").notNull(),
    category: varchar("category", { length: 32 }).notNull(),
    description: text("description"),
    oracleKind: varchar("oracle_kind", { length: 20 }).notNull(),
    oracleFeed: varchar("oracle_feed", { length: 120 }),
    resolutionTime: timestamp("resolution_time", { withTimezone: true }).notNull(),
    onChainPubkey: varchar("on_chain_pubkey", { length: 64 }),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("markets_status_resolution_idx").on(t.status, t.resolutionTime),
    index("markets_category_status_idx").on(t.category, t.status),
  ],
);

// Aggregate metrics for fast list rendering, refreshed by an indexer worker.
export const marketSnapshots = pgTable("market_snapshots", {
  marketId: uuid("market_id")
    .primaryKey()
    .references(() => markets.id, { onDelete: "cascade" }),
  liquidityUsd: numeric("liquidity_usd", { precision: 20, scale: 2 }),
  volume24hUsd: numeric("volume_24h_usd", { precision: 20, scale: 2 }),
  participantCount: integer("participant_count").notNull().default(0),
  impliedYes: numeric("implied_yes", { precision: 4, scale: 3 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const waitlist = pgTable(
  "waitlist",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    source: varchar("source", { length: 40 }),
    referralCode: varchar("referral_code", { length: 32 }),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("waitlist_email_idx").on(t.email)],
);

// Single-use gated access codes. Claimed once when redeemed at sign-in.
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    email: varchar("email", { length: 255 }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    claimedByWallet: varchar("claimed_by_wallet", { length: 64 }),
    claimedByEmail: varchar("claimed_by_email", { length: 255 }),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("invites_status_idx").on(t.status)],
);

// Opaque bearer sessions. Subject is a wallet pubkey or verified email.
// Only SHA-256(token) is persisted — the plaintext token never hits disk.
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    subjectKind: varchar("subject_kind", { length: 20 }).notNull(),
    subjectValue: varchar("subject_value", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
    userAgent: text("user_agent"),
    ipHash: varchar("ip_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("sessions_subject_idx").on(t.subjectKind, t.subjectValue),
    index("sessions_expires_idx").on(t.expiresAt),
  ],
);

// Short-lived email sign-in tokens. Hashed at rest, single-use.
export const magicLinkTokens = pgTable(
  "magic_link_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("magic_link_email_idx").on(t.email)],
);

// Single-use nonces issued for Sign-in-with-Solana challenges.
export const siwsNonces = pgTable(
  "siws_nonces",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nonce: varchar("nonce", { length: 64 }).notNull().unique(),
    walletAddress: varchar("wallet_address", { length: 64 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("siws_nonces_wallet_idx").on(t.walletAddress)],
);
