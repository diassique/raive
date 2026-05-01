// Dev helper: clear off-chain bet history so the UI shows a fresh portfolio.
// On-chain Bet PDAs stay on devnet (immutable); this only resets Postgres.
// Run with: pnpm --filter @raive/db exec tsx src/wipe-bets.ts

import "dotenv/config";
import { sql } from "drizzle-orm";
import { createDb } from "./index";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

const db = createDb(process.env.DATABASE_URL);

const before = await db.execute(sql`select count(*)::text as c from bets`);
console.log(`bets before: ${before.rows[0].c}`);

await db.execute(sql`delete from bets`);
await db.execute(sql`delete from market_snapshots`);
await db.execute(sql`update markets set on_chain_pubkey = null`);

const after = await db.execute(sql`select count(*)::text as c from bets`);
console.log(`bets after:  ${after.rows[0].c}`);
console.log("✓ snapshots cleared · markets.on_chain_pubkey reset to null");
