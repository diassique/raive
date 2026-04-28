import "dotenv/config";
import { createDb, markets } from "./index";
import { eq } from "drizzle-orm";

interface SeedMarket {
  slug: string;
  question: string;
  category: "crypto" | "macro" | "sports" | "politics" | "culture" | "onchain";
  description: string;
  oracleKind: "pyth" | "switchboard" | "chainlink" | "manual";
  oracleFeed: string | null;
  resolutionTime: string; // ISO
  status: "draft" | "live";
}

// Cohort-1 catalog. Pyth-resolvable (crypto prices) + manual-resolution
// (sports, macro prints, onchain milestones) so the resolver exercises both.
const SEED_MARKETS: SeedMarket[] = [
  {
    slug: "btc-150k-may10-2026",
    question: "BTC closes above $150,000 on May 10, 2026",
    category: "crypto",
    description:
      "Resolved YES if Pyth's BTC/USD price feed reports a close-of-day price above $150,000 on May 10, 2026 (UTC).",
    oracleKind: "pyth",
    oracleFeed: "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
    resolutionTime: "2026-05-10T20:00:00.000Z",
    status: "live",
  },
  {
    slug: "sol-200-may31-2026",
    question: "SOL closes above $200 on May 31, 2026",
    category: "crypto",
    description:
      "Resolved YES if Pyth's SOL/USD feed reports a close-of-day price above $200 on May 31, 2026 (UTC).",
    oracleKind: "pyth",
    oracleFeed: "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
    resolutionTime: "2026-05-31T23:00:00.000Z",
    status: "live",
  },
  {
    slug: "eth-5k-june1-2026",
    question: "ETH closes above $5,000 on June 1, 2026",
    category: "crypto",
    description:
      "Resolved YES if Pyth's ETH/USD feed reports a close-of-day price above $5,000 on June 1, 2026 (UTC).",
    oracleKind: "pyth",
    oracleFeed: "0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace",
    resolutionTime: "2026-06-01T23:00:00.000Z",
    status: "live",
  },
  {
    slug: "solana-dau-10m-may-2026",
    question: "Solana daily active wallets exceed 10M for any day in May 2026",
    category: "onchain",
    description:
      "Resolved YES if any single-day count from a verified on-chain analytics source (Solana Foundation, Dune, Blockworks Research) reports >10M daily active wallets on Solana during May 2026.",
    oracleKind: "manual",
    oracleFeed: null,
    resolutionTime: "2026-06-02T00:00:00.000Z",
    status: "live",
  },
  {
    slug: "arcium-1m-encrypted-txs-jun30",
    question: "Arcium mainnet hits 1M encrypted transactions by June 30, 2026",
    category: "onchain",
    description:
      "Resolved YES if Arcium's public mainnet program account shows cumulative encrypted-transaction count of 1,000,000 or more at any point on or before June 30, 2026 (UTC).",
    oracleKind: "manual",
    oracleFeed: null,
    resolutionTime: "2026-07-01T00:00:00.000Z",
    status: "live",
  },
  {
    slug: "us-cpi-april-2026-above-3-2",
    question: "US CPI YoY > 3.2% in the April 2026 print",
    category: "macro",
    description:
      "Resolved YES if the Bureau of Labor Statistics April 2026 CPI release reports YoY headline CPI strictly above 3.2%. Release scheduled mid-May.",
    oracleKind: "manual",
    oracleFeed: null,
    resolutionTime: "2026-05-15T13:00:00.000Z",
    status: "live",
  },
  {
    slug: "champions-league-2026-real-madrid",
    question: "Real Madrid wins UEFA Champions League 2025/26",
    category: "sports",
    description:
      "Resolved YES if Real Madrid CF lifts the trophy at the 2025/26 UEFA Champions League final on May 30, 2026 in Budapest.",
    oracleKind: "manual",
    oracleFeed: null,
    resolutionTime: "2026-05-30T23:00:00.000Z",
    status: "live",
  },
  {
    slug: "raive-top-3-frontier-hackathon",
    question: "RAIVE places top 3 at Solana Frontier Hackathon 2026",
    category: "culture",
    description:
      "Resolved YES if RAIVE is among the top 3 winners (any track, any tier) of Colosseum's Solana Frontier Hackathon 2026, announced May 11–15.",
    oracleKind: "manual",
    oracleFeed: null,
    resolutionTime: "2026-05-15T23:00:00.000Z",
    status: "live",
  },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  const db = createDb(process.env.DATABASE_URL);

  let inserted = 0;
  let updated = 0;

  for (const m of SEED_MARKETS) {
    const existing = await db
      .select({ id: markets.id })
      .from(markets)
      .where(eq(markets.slug, m.slug))
      .limit(1);

    if (existing[0]) {
      await db
        .update(markets)
        .set({
          question: m.question,
          category: m.category,
          description: m.description,
          oracleKind: m.oracleKind,
          oracleFeed: m.oracleFeed,
          resolutionTime: new Date(m.resolutionTime),
          status: m.status,
          updatedAt: new Date(),
        })
        .where(eq(markets.id, existing[0].id));
      updated++;
    } else {
      await db.insert(markets).values({
        slug: m.slug,
        question: m.question,
        category: m.category,
        description: m.description,
        oracleKind: m.oracleKind,
        oracleFeed: m.oracleFeed,
        resolutionTime: new Date(m.resolutionTime),
        status: m.status,
      });
      inserted++;
    }
  }

  console.log(`seed complete · ${inserted} inserted, ${updated} updated`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
