// Hand-built IDL generator for the RAIVE Anchor program.
//
// Why this exists: anchor 0.32.1's `anchor build` IDL extraction step calls
// `proc_macro2::Span::unwrap()` from anchor-syn — which only works inside a
// proc-macro context, not when building a regular lib with the `idl-build`
// feature. The compile fails, the .so still gets produced (separately by
// `cargo-build-sbf`), and `anchor build` ends with "Error: IDL doesn't exist".
//
// We dodge that whole pipeline by generating the IDL JSON ourselves from the
// known shape of the Rust source. Discriminators (8-byte tags Anchor uses to
// route instructions and identify account types) are computed identically to
// how anchor-syn does:
//   - instruction:  sha256("global:" + snake_case_name)[0..8]
//   - account type: sha256("account:" + PascalCaseName)[0..8]
//   - event:        sha256("event:" + PascalCaseName)[0..8]
//
// Run with: node scripts/generate-raive-idl.mjs

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const PROGRAM_ID = "6bsQMbV4DweZ9XnGD1dcZMnVbSJD8a6XTPwo2MPoxLQt";

function discriminator(prefix, name) {
  const hash = createHash("sha256").update(`${prefix}:${name}`).digest();
  return Array.from(hash.subarray(0, 8));
}

const ixDisc = (snakeName) => discriminator("global", snakeName);
const acctDisc = (typeName) => discriminator("account", typeName);
const eventDisc = (typeName) => discriminator("event", typeName);

/* ─────────────────────────────────────────────────────── shared types */

const oracleKindEnum = {
  name: "OracleKind",
  type: {
    kind: "enum",
    variants: [{ name: "Manual" }, { name: "Pyth" }],
  },
};

const marketStatusEnum = {
  name: "MarketStatus",
  type: {
    kind: "enum",
    variants: [
      { name: "Live" },
      { name: "Resolving" },
      { name: "Settled" },
      { name: "Voided" },
    ],
  },
};

const outcomeEnum = {
  name: "Outcome",
  type: {
    kind: "enum",
    variants: [{ name: "Pending" }, { name: "Yes" }, { name: "No" }],
  },
};

const betSideEnum = {
  name: "BetSide",
  type: { kind: "enum", variants: [{ name: "Yes" }, { name: "No" }] },
};

const createMarketParamsType = {
  name: "CreateMarketParams",
  type: {
    kind: "struct",
    fields: [
      { name: "questionHash", type: { array: ["u8", 32] } },
      { name: "oracleKind", type: { defined: { name: "OracleKind" } } },
      { name: "oracleFeed", type: "pubkey" },
      { name: "resolutionTime", type: "i64" },
    ],
  },
};

/* ─────────────────────────────────────────────────────── account structs
 *
 * Anchor 0.32 splits this into two halves:
 *   - `accounts[]` → only `{ name, discriminator }` (the on-chain anchor)
 *   - `types[]`    → the actual struct shape, referenced by name
 *
 * BorshAccountsCoder looks up the type definition in `types[]` keyed by
 * account name. Putting the struct inline in `accounts[]` makes the coder
 * throw "Account not found: <name>" at construction time.
 */

const marketAccountRef = { name: "Market", discriminator: acctDisc("Market") };
const betAccountRef = { name: "Bet", discriminator: acctDisc("Bet") };

const marketAccountType = {
  name: "Market",
  type: {
    kind: "struct",
    fields: [
      { name: "authority", type: "pubkey" },
      { name: "questionHash", type: { array: ["u8", 32] } },
      { name: "oracleKind", type: { defined: { name: "OracleKind" } } },
      { name: "oracleFeed", type: "pubkey" },
      { name: "usdcMint", type: "pubkey" },
      { name: "vault", type: "pubkey" },
      { name: "resolutionTime", type: "i64" },
      { name: "settledAt", type: "i64" },
      { name: "status", type: { defined: { name: "MarketStatus" } } },
      { name: "outcome", type: { defined: { name: "Outcome" } } },
      { name: "yesPool", type: "u64" },
      { name: "noPool", type: "u64" },
      { name: "betCount", type: "u64" },
      { name: "bump", type: "u8" },
      { name: "vaultAuthorityBump", type: "u8" },
    ],
  },
};

const betAccountType = {
  name: "Bet",
  type: {
    kind: "struct",
    fields: [
      { name: "market", type: "pubkey" },
      { name: "bettor", type: "pubkey" },
      { name: "side", type: { defined: { name: "BetSide" } } },
      { name: "amount", type: "u64" },
      { name: "redeemed", type: "bool" },
      { name: "createdAt", type: "i64" },
      { name: "bump", type: "u8" },
    ],
  },
};

/* ─────────────────────────────────────────────────────── instructions */

// Account modifiers used in the IDL spec:
//   writable: true   means `mut` in Rust
//   signer:   true   means `Signer<'info>`
//   pda: { seeds: [...] }   embeds PDA seeds for client-side derivation
//   address: "..."   pins to a literal pubkey

const SYSVAR_RENT = "SysvarRent111111111111111111111111111111111";
const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const ASSOCIATED_TOKEN_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";

const seedConst = (text) => ({
  kind: "const",
  value: Array.from(Buffer.from(text)),
});
const seedAccount = (path) => ({ kind: "account", path });
const seedArg = (path) => ({ kind: "arg", path });

const instructions = [
  {
    name: "create_market",
    discriminator: ixDisc("create_market"),
    accounts: [
      { name: "authority", writable: true, signer: true },
      {
        name: "market",
        writable: true,
        pda: {
          seeds: [seedConst("market"), seedArg("params.question_hash")],
        },
      },
      {
        name: "vault_authority",
        pda: {
          seeds: [seedConst("vault"), seedAccount("market")],
        },
      },
      { name: "usdc_mint" },
      { name: "vault", writable: true },
      { name: "system_program", address: SYSTEM_PROGRAM },
      { name: "token_program", address: TOKEN_PROGRAM },
      {
        name: "associated_token_program",
        address: ASSOCIATED_TOKEN_PROGRAM,
      },
      { name: "rent", address: SYSVAR_RENT },
    ],
    args: [{ name: "params", type: { defined: { name: "CreateMarketParams" } } }],
  },
  {
    name: "place_bet",
    discriminator: ixDisc("place_bet"),
    accounts: [
      { name: "bettor", writable: true, signer: true },
      {
        name: "market",
        writable: true,
        pda: {
          seeds: [seedConst("market"), seedAccount("market.question_hash")],
        },
      },
      { name: "vault", writable: true },
      { name: "bettor_token_account", writable: true },
      {
        name: "bet",
        writable: true,
        pda: {
          seeds: [
            seedConst("bet"),
            seedAccount("market"),
            seedAccount("bettor"),
          ],
        },
      },
      { name: "token_program", address: TOKEN_PROGRAM },
      { name: "system_program", address: SYSTEM_PROGRAM },
    ],
    args: [
      { name: "side", type: { defined: { name: "BetSide" } } },
      { name: "amount", type: "u64" },
    ],
  },
  {
    name: "settle_manual",
    discriminator: ixDisc("settle_manual"),
    accounts: [
      { name: "authority", signer: true },
      {
        name: "market",
        writable: true,
        pda: {
          seeds: [seedConst("market"), seedAccount("market.question_hash")],
        },
      },
    ],
    args: [{ name: "outcome", type: { defined: { name: "Outcome" } } }],
  },
  {
    name: "claim",
    discriminator: ixDisc("claim"),
    accounts: [
      { name: "bettor", writable: true, signer: true },
      {
        name: "market",
        writable: true,
        pda: {
          seeds: [seedConst("market"), seedAccount("market.question_hash")],
        },
      },
      {
        name: "bet",
        writable: true,
        pda: {
          seeds: [
            seedConst("bet"),
            seedAccount("market"),
            seedAccount("bettor"),
          ],
        },
      },
      { name: "vault", writable: true },
      {
        name: "vault_authority",
        pda: { seeds: [seedConst("vault"), seedAccount("market")] },
      },
      { name: "bettor_token_account", writable: true },
      { name: "token_program", address: TOKEN_PROGRAM },
    ],
    args: [],
  },
  {
    name: "void_market",
    discriminator: ixDisc("void_market"),
    accounts: [
      { name: "authority", signer: true },
      {
        name: "market",
        writable: true,
        pda: {
          seeds: [seedConst("market"), seedAccount("market.question_hash")],
        },
      },
    ],
    args: [],
  },
  {
    name: "refund",
    discriminator: ixDisc("refund"),
    accounts: [
      { name: "bettor", writable: true, signer: true },
      {
        name: "market",
        pda: {
          seeds: [seedConst("market"), seedAccount("market.question_hash")],
        },
      },
      {
        name: "bet",
        writable: true,
        pda: {
          seeds: [
            seedConst("bet"),
            seedAccount("market"),
            seedAccount("bettor"),
          ],
        },
      },
      { name: "vault", writable: true },
      {
        name: "vault_authority",
        pda: { seeds: [seedConst("vault"), seedAccount("market")] },
      },
      { name: "bettor_token_account", writable: true },
      { name: "token_program", address: TOKEN_PROGRAM },
    ],
    args: [],
  },
];

/* ─────────────────────────────────────────────────────── events & errors
 *
 * Same split as accounts: `events[]` holds `{name, discriminator}`, the
 * struct shape lives in `types[]` keyed by name. BorshEventCoder fails with
 * "Event not found: <name>" if the type isn't in `types[]`.
 */

const eventDefs = [
  ["MarketCreated", [
    { name: "market", type: "pubkey" },
    { name: "authority", type: "pubkey" },
    { name: "questionHash", type: { array: ["u8", 32] } },
    { name: "oracleKind", type: { defined: { name: "OracleKind" } } },
    { name: "resolutionTime", type: "i64" },
  ]],
  ["BetPlaced", [
    { name: "market", type: "pubkey" },
    { name: "bettor", type: "pubkey" },
    { name: "side", type: { defined: { name: "BetSide" } } },
    { name: "amount", type: "u64" },
  ]],
  ["MarketSettled", [
    { name: "market", type: "pubkey" },
    { name: "outcome", type: { defined: { name: "Outcome" } } },
    { name: "settledAt", type: "i64" },
    { name: "yesPool", type: "u64" },
    { name: "noPool", type: "u64" },
  ]],
  ["BetClaimed", [
    { name: "market", type: "pubkey" },
    { name: "bettor", type: "pubkey" },
    { name: "side", type: { defined: { name: "BetSide" } } },
    { name: "stake", type: "u64" },
    { name: "payout", type: "u64" },
  ]],
  ["MarketVoided", [
    { name: "market", type: "pubkey" },
    { name: "voidedAt", type: "i64" },
  ]],
  ["BetRefunded", [
    { name: "market", type: "pubkey" },
    { name: "bettor", type: "pubkey" },
    { name: "amount", type: "u64" },
  ]],
];

const events = eventDefs.map(([name]) => ({
  name,
  discriminator: eventDisc(name),
}));

const eventTypes = eventDefs.map(([name, fields]) => ({
  name,
  type: { kind: "struct", fields },
}));

// Order matters here — Anchor uses the index as the on-chain error code and
// the program emits codes starting at 6000 (Anchor's convention).
const errorMessages = [
  ["ResolutionTimeInPast", "resolution_time must be in the future"],
  ["ZeroAmount", "bet amount must be greater than zero"],
  ["MarketNotLive", "market is not accepting bets"],
  ["MarketNotSettleable", "market is not in a settleable state"],
  ["MarketNotVoidable", "market is not voidable from its current state"],
  ["MarketNotVoided", "market is not voided — refunds unavailable"],
  ["MarketNotSettled", "market is not settled — claims unavailable"],
  ["TooEarlyToSettle", "settlement attempted before resolution_time"],
  ["Unauthorized", "only the market authority can perform this action"],
  ["OracleMismatch", "oracle kind does not match this instruction"],
  ["InvalidOutcome", "manual settlement requires Yes or No outcome"],
  ["AlreadyRedeemed", "bet has already been claimed or refunded"],
  ["LosingSide", "you bet on the losing side — nothing to claim"],
  ["MathOverflow", "arithmetic overflow during payout calculation"],
  ["InvalidVault", "vault token account did not match expected PDA"],
];

const errors = errorMessages.map(([name, msg], i) => ({
  code: 6000 + i,
  name,
  msg,
}));

/* ─────────────────────────────────────────────────────── assemble */

const idl = {
  address: PROGRAM_ID,
  metadata: {
    name: "raive",
    version: "0.1.0",
    spec: "0.1.0",
    description: "RAIVE — dark-pool prediction markets on Solana",
  },
  instructions,
  accounts: [marketAccountRef, betAccountRef],
  events,
  errors,
  types: [
    marketAccountType,
    betAccountType,
    ...eventTypes,
    oracleKindEnum,
    marketStatusEnum,
    outcomeEnum,
    betSideEnum,
    createMarketParamsType,
  ],
};

const idlPath = resolve(REPO_ROOT, "target/idl/raive.json");
mkdirSync(dirname(idlPath), { recursive: true });
writeFileSync(idlPath, JSON.stringify(idl, null, 2) + "\n");

console.log(`✓ wrote IDL → ${idlPath}`);
console.log(`  program: ${PROGRAM_ID}`);
console.log(`  instructions: ${instructions.length}`);
console.log(`  accounts: 2  events: ${events.length}  errors: ${errors.length}`);
