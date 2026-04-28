import { z } from "zod";

export type SubjectKind = "wallet" | "email";

export interface Session {
  id: string;
  subjectKind: SubjectKind;
  subjectValue: string;
  expiresAt: Date;
  lastSeenAt: Date;
  createdAt: Date;
}

export interface IssuedSession {
  session: Session;
  /** Plaintext bearer token. Returned ONCE, never stored on the server. */
  token: string;
}

/** Attached to every authenticated request by the session middleware. */
export interface AuthContext {
  sessionId: string;
  subjectKind: SubjectKind;
  subjectValue: string;
}

export interface MagicLinkToken {
  id: string;
  email: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface SiwsNonce {
  id: string;
  nonce: string;
  walletAddress: string | null;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

/* --------------------------------------- inputs */

export const requestMagicLinkInput = z.object({
  email: z.string().email().max(255),
});
export type RequestMagicLinkInput = z.infer<typeof requestMagicLinkInput>;

export const verifyMagicLinkInput = z.object({
  token: z.string().min(10).max(128),
});
export type VerifyMagicLinkInput = z.infer<typeof verifyMagicLinkInput>;

export const siwsChallengeInput = z.object({
  walletAddress: z.string().min(32).max(64),
});
export type SiwsChallengeInput = z.infer<typeof siwsChallengeInput>;

export const siwsVerifyInput = z.object({
  message: z.string().min(1).max(4000),
  signature: z.string().min(1).max(256),
  walletAddress: z.string().min(32).max(64),
});
export type SiwsVerifyInput = z.infer<typeof siwsVerifyInput>;
