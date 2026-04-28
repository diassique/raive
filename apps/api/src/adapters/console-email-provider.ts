import type {
  EmailProvider,
  MagicLinkEmailPayload,
} from "@raive/core";

/**
 * Dev-only email adapter — logs the magic link to stdout. Swap for a real
 * provider (Resend / Postmark / SES) before any production traffic.
 */
export class ConsoleEmailProvider implements EmailProvider {
  async sendMagicLink(payload: MagicLinkEmailPayload): Promise<void> {
    console.log(
      `[email:stub] to=${payload.to} ttl=${payload.expiresInMinutes}m link=${payload.magicLinkUrl}`,
    );
  }
}
