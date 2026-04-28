import { eq, lt, magicLinkTokens, type Database } from "@raive/db";
import type { MagicLinkToken } from "../domain/session";
import type { CreateMagicLinkData, MagicLinkRepository } from "./types";

function toDomain(row: typeof magicLinkTokens.$inferSelect): MagicLinkToken {
  return {
    id: row.id,
    email: row.email,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleMagicLinkRepository implements MagicLinkRepository {
  constructor(private readonly db: Database) {}

  async findByTokenHash(tokenHash: string): Promise<MagicLinkToken | null> {
    const rows = await this.db
      .select()
      .from(magicLinkTokens)
      .where(eq(magicLinkTokens.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ? toDomain(rows[0]) : null;
  }

  async create(data: CreateMagicLinkData): Promise<MagicLinkToken> {
    const rows = await this.db
      .insert(magicLinkTokens)
      .values({
        tokenHash: data.tokenHash,
        email: data.email,
        expiresAt: data.expiresAt,
      })
      .returning();
    return toDomain(rows[0]);
  }

  async consume(id: string): Promise<void> {
    await this.db
      .update(magicLinkTokens)
      .set({ consumedAt: new Date() })
      .where(eq(magicLinkTokens.id, id));
  }

  async deleteExpired(now: Date): Promise<number> {
    const rows = await this.db
      .delete(magicLinkTokens)
      .where(lt(magicLinkTokens.expiresAt, now))
      .returning({ id: magicLinkTokens.id });
    return rows.length;
  }
}
