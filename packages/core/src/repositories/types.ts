import type {
  Invite,
  InviteStatus,
  MagicLinkToken,
  Market,
  MarketCategory,
  MarketSnapshot,
  MarketStatus,
  MarketWithSnapshot,
  OracleKind,
  Session,
  SiwsNonce,
  SubjectKind,
  WaitlistEntry,
} from "../domain";

/* ----------------------------------------------------- markets */

export interface CreateMarketData {
  slug: string;
  question: string;
  category: MarketCategory;
  description?: string | null;
  oracleKind: OracleKind;
  oracleFeed?: string | null;
  resolutionTime: Date;
}

export interface ListMarketsFilter {
  status?: MarketStatus;
  category?: MarketCategory;
  limit: number;
  offset: number;
}

export interface MarketRepository {
  findById(id: string): Promise<MarketWithSnapshot | null>;
  findBySlug(slug: string): Promise<MarketWithSnapshot | null>;
  list(filter: ListMarketsFilter): Promise<MarketWithSnapshot[]>;
  create(data: CreateMarketData): Promise<Market>;
  setStatus(id: string, status: MarketStatus): Promise<Market>;
  upsertSnapshot(snapshot: MarketSnapshot): Promise<MarketSnapshot>;
}

/* ----------------------------------------------------- waitlist */

export interface CreateWaitlistEntryData {
  email: string;
  source?: string | null;
  referralCode?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface WaitlistRepository {
  findByEmail(email: string): Promise<WaitlistEntry | null>;
  add(data: CreateWaitlistEntryData): Promise<WaitlistEntry>;
  count(): Promise<number>;
}

/* ----------------------------------------------------- invites */

export interface CreateInviteData {
  code: string;
  email?: string | null;
  expiresAt?: Date | null;
}

export interface InviteRepository {
  findByCode(code: string): Promise<Invite | null>;
  create(data: CreateInviteData): Promise<Invite>;
  markClaimed(
    id: string,
    subject: { walletAddress?: string | null; email?: string | null },
  ): Promise<Invite>;
  setStatus(id: string, status: InviteStatus): Promise<Invite>;
}

/* ----------------------------------------------------- sessions */

export interface CreateSessionData {
  tokenHash: string;
  subjectKind: SubjectKind;
  subjectValue: string;
  expiresAt: Date;
  userAgent?: string | null;
  ipHash?: string | null;
}

export interface SessionRepository {
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  create(data: CreateSessionData): Promise<Session>;
  touch(id: string): Promise<void>;
  deleteById(id: string): Promise<void>;
  /**
   * Delete sessions that are either past `expires_at` (`expiredBefore`) OR
   * have not been touched since `idleSince`. The two conditions are OR'd,
   * so a single SQL DELETE handles both cleanup paths.
   */
  purgeStale(args: { expiredBefore: Date; idleSince: Date }): Promise<number>;
}

/* ----------------------------------------------------- magic link tokens */

export interface CreateMagicLinkData {
  tokenHash: string;
  email: string;
  expiresAt: Date;
}

export interface MagicLinkRepository {
  findByTokenHash(tokenHash: string): Promise<MagicLinkToken | null>;
  create(data: CreateMagicLinkData): Promise<MagicLinkToken>;
  consume(id: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

/* ----------------------------------------------------- siws nonces */

export interface CreateSiwsNonceData {
  nonce: string;
  walletAddress?: string | null;
  expiresAt: Date;
}

export interface SiwsNonceRepository {
  findByNonce(nonce: string): Promise<SiwsNonce | null>;
  create(data: CreateSiwsNonceData): Promise<SiwsNonce>;
  consume(id: string): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}
