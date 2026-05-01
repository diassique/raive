import { Connection, PublicKey } from "@solana/web3.js";
import { createDb, type Database } from "@raive/db";
import {
  AuthService,
  BetService,
  CleanupService,
  DrizzleBetRepository,
  DrizzleInviteRepository,
  DrizzleMagicLinkRepository,
  DrizzleMarketRepository,
  DrizzleSessionRepository,
  DrizzleSiwsNonceRepository,
  DrizzleWaitlistRepository,
  InviteService,
  MarketService,
  MemoryRateLimiter,
  SessionService,
  WaitlistService,
  loadConfig,
  type BetRepository,
  type BetVerifier,
  type Config,
  type EmailProvider,
  type InviteRepository,
  type MagicLinkRepository,
  type MarketRepository,
  type RateLimiter,
  type SessionRepository,
  type SiwsNonceRepository,
  type SiwsVerifier,
  type WaitlistRepository,
} from "@raive/core";
import { ConsoleEmailProvider } from "./adapters/console-email-provider";
import { NobleSiwsVerifier } from "./adapters/noble-siws-verifier";
import { SolanaBetVerifier } from "./adapters/solana-bet-verifier";
import raiveIdl from "./lib/raive-idl.json";

export interface Container {
  config: Config;
  db: Database;
  repositories: {
    markets: MarketRepository;
    bets: BetRepository;
    waitlist: WaitlistRepository;
    invites: InviteRepository;
    sessions: SessionRepository;
    magicLinks: MagicLinkRepository;
    siwsNonces: SiwsNonceRepository;
  };
  services: {
    markets: MarketService;
    bets: BetService;
    waitlist: WaitlistService;
    invites: InviteService;
    sessions: SessionService;
    auth: AuthService;
    cleanup: CleanupService;
  };
  infra: {
    rateLimiter: RateLimiter;
    email: EmailProvider;
    siwsVerifier: SiwsVerifier;
    betVerifier: BetVerifier;
  };
}

export function createContainer(): Container {
  const config = loadConfig();
  const db = createDb(config.DATABASE_URL);

  const rateLimiter = new MemoryRateLimiter();
  const email = new ConsoleEmailProvider();
  const siwsVerifier = new NobleSiwsVerifier();

  const solanaConnection = new Connection(config.SOLANA_RPC_URL, "confirmed");
  const programId = new PublicKey(raiveIdl.address);
  const betVerifier: BetVerifier = new SolanaBetVerifier(
    solanaConnection,
    raiveIdl,
    programId,
  );

  const marketsRepo = new DrizzleMarketRepository(db);
  const betsRepo = new DrizzleBetRepository(db);
  const waitlistRepo = new DrizzleWaitlistRepository(db);
  const invitesRepo = new DrizzleInviteRepository(db);
  const sessionsRepo = new DrizzleSessionRepository(db);
  const magicLinksRepo = new DrizzleMagicLinkRepository(db);
  const siwsNoncesRepo = new DrizzleSiwsNonceRepository(db);

  const sessionService = new SessionService(sessionsRepo, {
    ttlHours: config.SESSION_TTL_HOURS,
    idleTimeoutHours: config.SESSION_IDLE_TIMEOUT_HOURS,
  });
  const cleanupService = new CleanupService(
    sessionsRepo,
    magicLinksRepo,
    siwsNoncesRepo,
    { idleTimeoutMs: sessionService.idleTimeoutMs },
  );
  const authService = new AuthService(
    sessionService,
    siwsNoncesRepo,
    siwsVerifier,
    magicLinksRepo,
    email,
    {
      appUrl: config.APP_URL,
      appDomain: config.APP_DOMAIN,
      solanaCluster: config.SOLANA_CLUSTER,
      magicLinkTtlMinutes: config.MAGIC_LINK_TTL_MINUTES,
      siwsNonceTtlMinutes: config.SIWS_NONCE_TTL_MINUTES,
    },
  );

  return {
    config,
    db,
    repositories: {
      markets: marketsRepo,
      bets: betsRepo,
      waitlist: waitlistRepo,
      invites: invitesRepo,
      sessions: sessionsRepo,
      magicLinks: magicLinksRepo,
      siwsNonces: siwsNoncesRepo,
    },
    services: {
      markets: new MarketService(marketsRepo),
      bets: new BetService(betsRepo, marketsRepo, betVerifier),
      waitlist: new WaitlistService(waitlistRepo),
      invites: new InviteService(invitesRepo),
      sessions: sessionService,
      auth: authService,
      cleanup: cleanupService,
    },
    infra: {
      rateLimiter,
      email,
      siwsVerifier,
      betVerifier,
    },
  };
}
