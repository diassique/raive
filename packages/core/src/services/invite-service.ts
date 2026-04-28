import { randomBytes } from "node:crypto";
import type { Invite } from "../domain/invite";
import { ForbiddenError, NotFoundError } from "../domain/errors";
import type { InviteRepository } from "../repositories/types";

export class InviteService {
  constructor(private readonly invites: InviteRepository) {}

  async issue(opts: { email?: string; expiresInDays?: number } = {}): Promise<Invite> {
    const code = generateInviteCode();
    const expiresAt = opts.expiresInDays
      ? new Date(Date.now() + opts.expiresInDays * 24 * 60 * 60 * 1000)
      : null;
    return this.invites.create({
      code,
      email: opts.email ?? null,
      expiresAt,
    });
  }

  async redeem(
    code: string,
    subject: { walletAddress?: string; email?: string },
  ): Promise<Invite> {
    const invite = await this.invites.findByCode(code);
    if (!invite) throw new NotFoundError("Invite");

    if (invite.status !== "active") {
      throw new ForbiddenError(`Invite is ${invite.status}`);
    }
    if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
      await this.invites.setStatus(invite.id, "expired");
      throw new ForbiddenError("Invite is expired");
    }
    if (invite.email && subject.email && invite.email !== subject.email) {
      throw new ForbiddenError("Invite is bound to a different email");
    }

    return this.invites.markClaimed(invite.id, {
      walletAddress: subject.walletAddress ?? null,
      email: subject.email ?? null,
    });
  }
}

// Crockford-style alphabet: no 0/O/1/I to keep printed codes unambiguous.
const INVITE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateInviteCode(): string {
  const bytes = randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i++) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    if (i === 3 || i === 7 || i === 11) out += "-";
  }
  return out;
}
