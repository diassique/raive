import type {
  MagicLinkRepository,
  SessionRepository,
  SiwsNonceRepository,
} from "../repositories/types";

export interface CleanupReport {
  sessions: number;
  magicLinks: number;
  siwsNonces: number;
}

export interface CleanupOptions {
  /** Sessions are killed if `last_seen_at` is older than `now - idleTimeoutMs`. */
  idleTimeoutMs: number;
}

/**
 * Periodic janitor for auth-related rows: expired sessions, idle sessions,
 * expired magic-link tokens, expired SIWS nonces. Three concurrent DELETEs
 * per tick — safe at hourly cadence without holding long-lived connections.
 */
export class CleanupService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly magicLinks: MagicLinkRepository,
    private readonly siwsNonces: SiwsNonceRepository,
    private readonly opts: CleanupOptions,
  ) {}

  async runOnce(now: Date = new Date()): Promise<CleanupReport> {
    const idleSince = new Date(now.getTime() - this.opts.idleTimeoutMs);

    const [sessionCount, magicLinkCount, siwsNonceCount] = await Promise.all([
      this.sessions.purgeStale({ expiredBefore: now, idleSince }),
      this.magicLinks.deleteExpired(now),
      this.siwsNonces.deleteExpired(now),
    ]);

    return {
      sessions: sessionCount,
      magicLinks: magicLinkCount,
      siwsNonces: siwsNonceCount,
    };
  }
}
