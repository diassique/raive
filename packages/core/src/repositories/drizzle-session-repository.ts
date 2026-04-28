import { eq, lt, or, sessions, type Database } from "@raive/db";
import type { Session, SubjectKind } from "../domain/session";
import type { CreateSessionData, SessionRepository } from "./types";

function toDomain(row: typeof sessions.$inferSelect): Session {
  return {
    id: row.id,
    subjectKind: row.subjectKind as SubjectKind,
    subjectValue: row.subjectValue,
    expiresAt: row.expiresAt,
    lastSeenAt: row.lastSeenAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleSessionRepository implements SessionRepository {
  constructor(private readonly db: Database) {}

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ? toDomain(rows[0]) : null;
  }

  async create(data: CreateSessionData): Promise<Session> {
    const rows = await this.db
      .insert(sessions)
      .values({
        tokenHash: data.tokenHash,
        subjectKind: data.subjectKind,
        subjectValue: data.subjectValue,
        expiresAt: data.expiresAt,
        userAgent: data.userAgent ?? null,
        ipHash: data.ipHash ?? null,
      })
      .returning();
    return toDomain(rows[0]);
  }

  async touch(id: string): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(sessions.id, id));
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, id));
  }

  async purgeStale(args: {
    expiredBefore: Date;
    idleSince: Date;
  }): Promise<number> {
    const rows = await this.db
      .delete(sessions)
      .where(
        or(
          lt(sessions.expiresAt, args.expiredBefore),
          lt(sessions.lastSeenAt, args.idleSince),
        ),
      )
      .returning({ id: sessions.id });
    return rows.length;
  }
}
