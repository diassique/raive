import {
  joinWaitlistInput,
  type JoinWaitlistInput,
  type WaitlistEntry,
} from "../domain/waitlist";
import { ValidationError } from "../domain/errors";
import type { WaitlistRepository } from "../repositories/types";

export class WaitlistService {
  constructor(private readonly waitlist: WaitlistRepository) {}

  async join(rawInput: unknown): Promise<{ entry: WaitlistEntry; isNew: boolean }> {
    const input = parse(joinWaitlistInput, rawInput) as JoinWaitlistInput;
    const email = input.email.trim().toLowerCase();

    const existing = await this.waitlist.findByEmail(email);
    const entry = await this.waitlist.add({
      email,
      source: input.source ?? null,
      referralCode: input.referralCode ?? null,
      metadata: input.metadata ?? null,
    });
    return { entry, isNew: !existing };
  }

  async totalSignups(): Promise<number> {
    return this.waitlist.count();
  }
}

function parse<T>(schema: { parse: (v: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (err) {
    if (err instanceof Error) throw new ValidationError(err.message);
    throw err;
  }
}
