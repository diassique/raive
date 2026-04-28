export interface MagicLinkEmailPayload {
  to: string;
  subject: string;
  magicLinkUrl: string;
  expiresInMinutes: number;
}

/**
 * Transactional email port. Dev adapter logs to console; prod adapters wrap
 * Resend, Postmark, SES, etc.
 */
export interface EmailProvider {
  sendMagicLink(payload: MagicLinkEmailPayload): Promise<void>;
}
