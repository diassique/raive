import { eq, sql, waitlist, type Database } from "@raive/db";
import type { WaitlistEntry } from "../domain/waitlist";
import type { CreateWaitlistEntryData, WaitlistRepository } from "./types";

function toDomain(row: typeof waitlist.$inferSelect): WaitlistEntry {
  return {
    id: row.id,
    email: row.email,
    source: row.source,
    referralCode: row.referralCode,
    metadata: (row.metadata as Record<string, unknown> | null) ?? null,
    createdAt: row.createdAt,
  };
}

export class DrizzleWaitlistRepository implements WaitlistRepository {
  constructor(private readonly db: Database) {}

  async findByEmail(email: string): Promise<WaitlistEntry | null> {
    const rows = await this.db
      .select()
      .from(waitlist)
      .where(eq(waitlist.email, email))
      .limit(1);
    return rows[0] ? toDomain(rows[0]) : null;
  }

  async add(data: CreateWaitlistEntryData): Promise<WaitlistEntry> {
    const rows = await this.db
      .insert(waitlist)
      .values({
        email: data.email,
        source: data.source ?? null,
        referralCode: data.referralCode ?? null,
        metadata: data.metadata ?? null,
      })
      .onConflictDoUpdate({
        target: waitlist.email,
        set: {
          source: data.source ?? null,
          referralCode: data.referralCode ?? null,
          metadata: data.metadata ?? null,
        },
      })
      .returning();
    return toDomain(rows[0]);
  }

  async count(): Promise<number> {
    const rows = await this.db
      .select({ count: sql<string>`count(*)::text` })
      .from(waitlist);
    return Number(rows[0]?.count ?? 0);
  }
}
