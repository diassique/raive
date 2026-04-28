import { eq, invites, type Database } from "@raive/db";
import type { Invite, InviteStatus } from "../domain/invite";
import type { CreateInviteData, InviteRepository } from "./types";

function toDomain(row: typeof invites.$inferSelect): Invite {
  return {
    id: row.id,
    code: row.code,
    email: row.email,
    status: row.status as InviteStatus,
    claimedByWallet: row.claimedByWallet,
    claimedByEmail: row.claimedByEmail,
    claimedAt: row.claimedAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleInviteRepository implements InviteRepository {
  constructor(private readonly db: Database) {}

  async findByCode(code: string): Promise<Invite | null> {
    const rows = await this.db
      .select()
      .from(invites)
      .where(eq(invites.code, code))
      .limit(1);
    return rows[0] ? toDomain(rows[0]) : null;
  }

  async create(data: CreateInviteData): Promise<Invite> {
    const rows = await this.db
      .insert(invites)
      .values({
        code: data.code,
        email: data.email ?? null,
        expiresAt: data.expiresAt ?? null,
      })
      .returning();
    return toDomain(rows[0]);
  }

  async markClaimed(
    id: string,
    subject: { walletAddress?: string | null; email?: string | null },
  ): Promise<Invite> {
    const rows = await this.db
      .update(invites)
      .set({
        status: "claimed",
        claimedByWallet: subject.walletAddress ?? null,
        claimedByEmail: subject.email ?? null,
        claimedAt: new Date(),
      })
      .where(eq(invites.id, id))
      .returning();
    return toDomain(rows[0]);
  }

  async setStatus(id: string, status: InviteStatus): Promise<Invite> {
    const rows = await this.db
      .update(invites)
      .set({ status })
      .where(eq(invites.id, id))
      .returning();
    return toDomain(rows[0]);
  }
}
