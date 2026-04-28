import { randomBytes } from "node:crypto";
import type { IssuedSession } from "../domain/session";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../domain/errors";
import type { EmailProvider } from "../ports/email-provider";
import type { SiwsVerifier } from "../ports/siws-verifier";
import type {
  MagicLinkRepository,
  SiwsNonceRepository,
} from "../repositories/types";
import { hashToken, SessionService } from "./session-service";

export interface AuthServiceOptions {
  appUrl: string;
  appDomain: string;
  solanaCluster: "mainnet-beta" | "devnet" | "testnet";
  magicLinkTtlMinutes: number;
  siwsNonceTtlMinutes: number;
}

const DEFAULT_OPTS: AuthServiceOptions = {
  appUrl: "http://localhost:3000",
  appDomain: "localhost:3000",
  solanaCluster: "devnet",
  magicLinkTtlMinutes: 15,
  siwsNonceTtlMinutes: 10,
};

export interface SiwsChallenge {
  nonce: string;
  message: string;
  expiresAt: Date;
}

export class AuthService {
  private readonly opts: AuthServiceOptions;

  constructor(
    private readonly sessionService: SessionService,
    private readonly siwsNonces: SiwsNonceRepository,
    private readonly siwsVerifier: SiwsVerifier,
    private readonly magicLinks: MagicLinkRepository,
    private readonly email: EmailProvider,
    opts: Partial<AuthServiceOptions> = {},
  ) {
    this.opts = { ...DEFAULT_OPTS, ...opts };
  }

  async issueSiwsChallenge(walletAddress: string): Promise<SiwsChallenge> {
    const nonce = randomBytes(16).toString("hex");
    const expiresAt = new Date(
      Date.now() + this.opts.siwsNonceTtlMinutes * 60 * 1000,
    );

    await this.siwsNonces.create({ nonce, walletAddress, expiresAt });

    const message = this.buildSiwsMessage({
      walletAddress,
      nonce,
      issuedAt: new Date(),
      expiresAt,
    });

    return { nonce, message, expiresAt };
  }

  async verifySiwsAndIssueSession(input: {
    walletAddress: string;
    message: string;
    signature: string;
    meta?: { userAgent?: string; ipHash?: string };
  }): Promise<IssuedSession> {
    const parsed = parseSiwsMessage(input.message);
    if (!parsed) throw new ValidationError("Malformed SIWS message");

    const nonceRow = await this.siwsNonces.findByNonce(parsed.nonce);
    if (!nonceRow) throw new UnauthorizedError("Unknown nonce");
    if (nonceRow.consumedAt) throw new UnauthorizedError("Nonce already used");
    if (nonceRow.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedError("Nonce expired");
    }
    if (
      nonceRow.walletAddress &&
      nonceRow.walletAddress !== input.walletAddress
    ) {
      throw new UnauthorizedError("Nonce bound to a different wallet");
    }

    const result = await this.siwsVerifier.verify({
      message: input.message,
      walletAddress: input.walletAddress,
      signature: input.signature,
      expectedNonce: parsed.nonce,
      now: new Date(),
    });
    if (!result.ok) {
      throw new UnauthorizedError(`SIWS verification failed: ${result.reason ?? "unknown"}`);
    }

    await this.siwsNonces.consume(nonceRow.id);

    return this.sessionService.issue(
      { kind: "wallet", value: input.walletAddress },
      input.meta ?? {},
    );
  }

  async requestMagicLink(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(
      Date.now() + this.opts.magicLinkTtlMinutes * 60 * 1000,
    );

    await this.magicLinks.create({
      tokenHash,
      email: normalized,
      expiresAt,
    });

    const magicLinkUrl = `${this.opts.appUrl.replace(/\/$/, "")}/signin/verify?token=${token}`;

    await this.email.sendMagicLink({
      to: normalized,
      subject: "Your RAIVE sign-in link",
      magicLinkUrl,
      expiresInMinutes: this.opts.magicLinkTtlMinutes,
    });
  }

  async verifyMagicLinkAndIssueSession(
    token: string,
    meta: { userAgent?: string; ipHash?: string } = {},
  ): Promise<IssuedSession> {
    const tokenHash = hashToken(token);
    const row = await this.magicLinks.findByTokenHash(tokenHash);
    if (!row) throw new NotFoundError("Magic link");
    if (row.consumedAt) throw new ForbiddenError("Link already used");
    if (row.expiresAt.getTime() < Date.now()) {
      throw new ForbiddenError("Link expired");
    }

    await this.magicLinks.consume(row.id);

    return this.sessionService.issue(
      { kind: "email", value: row.email },
      meta,
    );
  }

  private buildSiwsMessage(args: {
    walletAddress: string;
    nonce: string;
    issuedAt: Date;
    expiresAt: Date;
  }): string {
    const lines = [
      `${this.opts.appDomain} wants you to sign in with your Solana account:`,
      args.walletAddress,
      "",
      "Sign in to RAIVE.",
      "",
      `URI: ${this.opts.appUrl}`,
      `Version: 1`,
      `Chain: solana:${this.opts.solanaCluster}`,
      `Nonce: ${args.nonce}`,
      `Issued At: ${args.issuedAt.toISOString()}`,
      `Expiration Time: ${args.expiresAt.toISOString()}`,
    ];
    return lines.join("\n");
  }
}

export interface ParsedSiwsMessage {
  walletAddress: string;
  domain: string;
  uri: string;
  nonce: string;
  issuedAt: Date;
  expiresAt: Date | null;
}

export function parseSiwsMessage(message: string): ParsedSiwsMessage | null {
  const lines = message.split("\n");
  if (lines.length < 6) return null;
  const domainLine = lines[0];
  const walletLine = lines[1];
  if (!domainLine || !walletLine) return null;
  const domainMatch = domainLine.match(/^(\S+) wants you to sign in /);
  if (!domainMatch) return null;

  const kv = new Map<string, string>();
  for (const line of lines) {
    const m = line.match(/^([A-Za-z ]+): (.+)$/);
    if (m) kv.set(m[1].trim(), m[2].trim());
  }

  const nonce = kv.get("Nonce");
  const uri = kv.get("URI");
  const issuedAtRaw = kv.get("Issued At");
  const expiresRaw = kv.get("Expiration Time");
  if (!nonce || !uri || !issuedAtRaw) return null;

  const issuedAt = new Date(issuedAtRaw);
  if (Number.isNaN(issuedAt.getTime())) return null;
  const expiresAt = expiresRaw ? new Date(expiresRaw) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return null;

  return {
    walletAddress: walletLine.trim(),
    domain: domainMatch[1],
    uri,
    nonce,
    issuedAt,
    expiresAt,
  };
}
