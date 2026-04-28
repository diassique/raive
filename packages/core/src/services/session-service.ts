import { createHash, randomBytes } from "node:crypto";
import type { AuthContext, IssuedSession, SubjectKind } from "../domain/session";
import type { SessionRepository } from "../repositories/types";

export interface SessionServiceOptions {
  ttlHours: number;
  /** Idle window — sessions inactive longer than this are killed on touch. */
  idleTimeoutHours: number;
}

const DEFAULT_TTL_HOURS = 24 * 30;
const DEFAULT_IDLE_HOURS = 24 * 7;

/**
 * Opaque-token sessions. The plaintext token leaves the server exactly once,
 * via Set-Cookie. Only SHA-256(token) is persisted, so a DB leak surrenders
 * no live sessions.
 *
 * Two independent expiries are enforced — either one kills the session:
 *   • absolute: `expires_at < now`              (default 30 days)
 *   • idle:     `last_seen_at + idleMs < now`   (default  7 days)
 */
export class SessionService {
  private readonly ttlMs: number;
  private readonly idleMs: number;

  constructor(
    private readonly sessions: SessionRepository,
    opts: Partial<SessionServiceOptions> = {},
  ) {
    this.ttlMs = (opts.ttlHours ?? DEFAULT_TTL_HOURS) * 60 * 60 * 1000;
    this.idleMs = (opts.idleTimeoutHours ?? DEFAULT_IDLE_HOURS) * 60 * 60 * 1000;
  }

  async issue(
    subject: { kind: SubjectKind; value: string },
    meta: { userAgent?: string; ipHash?: string } = {},
  ): Promise<IssuedSession> {
    const token = generateOpaqueToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + this.ttlMs);

    const session = await this.sessions.create({
      tokenHash,
      subjectKind: subject.kind,
      subjectValue: subject.value,
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ipHash: meta.ipHash ?? null,
    });

    return { session, token };
  }

  async authenticate(token: string): Promise<AuthContext | null> {
    const tokenHash = hashToken(token);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) return null;

    const now = Date.now();
    if (
      session.expiresAt.getTime() < now ||
      session.lastSeenAt.getTime() < now - this.idleMs
    ) {
      await this.sessions.deleteById(session.id);
      return null;
    }

    // Best-effort last-seen update — don't block the request on it.
    void this.sessions.touch(session.id).catch(() => undefined);
    return {
      sessionId: session.id,
      subjectKind: session.subjectKind,
      subjectValue: session.subjectValue,
    };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.sessions.deleteById(sessionId);
  }

  /** Idle window in ms — exposed so the janitor uses the same threshold. */
  get idleTimeoutMs(): number {
    return this.idleMs;
  }
}

function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
