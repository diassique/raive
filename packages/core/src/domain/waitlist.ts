import { z } from "zod";

export interface WaitlistEntry {
  id: string;
  email: string;
  source: string | null;
  referralCode: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export const joinWaitlistInput = z.object({
  email: z.string().email().max(255),
  source: z.string().max(40).optional(),
  referralCode: z.string().max(32).optional(),
  metadata: z.record(z.unknown()).optional(),
});
export type JoinWaitlistInput = z.infer<typeof joinWaitlistInput>;
