import { eq, lt, siwsNonces, type Database } from "@raive/db";
import type { SiwsNonce } from "../domain/session";
import type { CreateSiwsNonceData, SiwsNonceRepository } from "./types";

function toDomain(row: typeof siwsNonces.$inferSelect): SiwsNonce {
  return {
    id: row.id,
    nonce: row.nonce,
    walletAddress: row.walletAddress,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleSiwsNonceRepository implements SiwsNonceRepository {
  constructor(private readonly db: Database) {}

  async findByNonce(nonce: string): Promise<SiwsNonce | null> {
    const rows = await this.db
      .select()
      .from(siwsNonces)
      .where(eq(siwsNonces.nonce, nonce))
      .limit(1);
    return rows[0] ? toDomain(rows[0]) : null;
  }

  async create(data: CreateSiwsNonceData): Promise<SiwsNonce> {
    const rows = await this.db
      .insert(siwsNonces)
      .values({
        nonce: data.nonce,
        walletAddress: data.walletAddress ?? null,
        expiresAt: data.expiresAt,
      })
      .returning();
    return toDomain(rows[0]);
  }

  async consume(id: string): Promise<void> {
    await this.db
      .update(siwsNonces)
      .set({ consumedAt: new Date() })
      .where(eq(siwsNonces.id, id));
  }

  async deleteExpired(now: Date): Promise<number> {
    const rows = await this.db
      .delete(siwsNonces)
      .where(lt(siwsNonces.expiresAt, now))
      .returning({ id: siwsNonces.id });
    return rows.length;
  }
}
