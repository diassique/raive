import { z } from "zod";

export type InviteStatus = "active" | "claimed" | "revoked" | "expired";

export interface Invite {
  id: string;
  code: string;
  email: string | null;
  status: InviteStatus;
  claimedByWallet: string | null;
  claimedByEmail: string | null;
  claimedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

export const redeemInviteInput = z.object({
  code: z.string().min(4).max(32),
});
export type RedeemInviteInput = z.infer<typeof redeemInviteInput>;
