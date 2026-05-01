// Admin tool: deploys ONE catalog market on-chain (so the bet UI can hit it)
// and mints test USDC to any pubkey you list.
//
// Why this exists: catalog markets in our Postgres are pre-seeded for the UI,
// but each one needs a separate Anchor `create_market` call to exist on-chain
// before the bet form can place real bets against it. Test USDC works the
// same way — we mint a fresh dev mint per session so deploys don't pollute
// each other.
//
// Usage:
//
//   node scripts/deploy-demo-market.mjs                      # deploy + admin USDC
//   node scripts/deploy-demo-market.mjs --slug btc-150k-may10-2026
//   node scripts/deploy-demo-market.mjs --mint <PHANTOM_PUBKEY>
//   node scripts/deploy-demo-market.mjs --mint <PUBKEY> --usdc 500
//
// Flags:
//   --slug <slug>     market slug to deploy (defaults to first live market)
//   --mint <pubkey>   mint 1000 USDC to this wallet (repeatable)
//   --usdc <n>        amount per --mint recipient (default 1000)
//   --rpc <url>       override RPC (default http://localhost:8899)

import * as anchor from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  mintTo,
  getOrCreateAssociatedTokenAccount,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { sha256 } from "@noble/hashes/sha2.js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { BN, AnchorProvider, Program, Wallet } =
  (anchor.default ?? anchor);

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");

const ONE_USDC = 1_000_000n;
const USDC_DECIMALS = 6;

/* ─────────────────────────────────────────────── argv */

const args = process.argv.slice(2);
function flag(name, fallback) {
  const idx = args.indexOf(name);
  if (idx === -1) return fallback;
  return args[idx + 1];
}
function flagAll(name) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name && args[i + 1]) out.push(args[i + 1]);
  }
  return out;
}

const RPC = flag("--rpc", process.env.RAIVE_RPC_URL ?? "http://localhost:8899");
const SLUG = flag("--slug", null);
const RECIPIENTS = flagAll("--mint");
const USDC_AMOUNT = BigInt(flag("--usdc", "1000"));

/* ─────────────────────────────────────────────── load admin keypair */

const ADMIN_KEYPAIR_PATH = [
  join(REPO_ROOT, ".local-secrets", "admin-keypair.json"),
  join(homedir(), ".config", "solana", "id.json"),
].find(existsSync);
if (!ADMIN_KEYPAIR_PATH) {
  console.error("✗ no admin keypair (.local-secrets/admin-keypair.json or ~/.config/solana/id.json)");
  process.exit(1);
}
const admin = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(readFileSync(ADMIN_KEYPAIR_PATH, "utf8"))),
);

/* ─────────────────────────────────────────────── connection + program */

const idlPath = resolve(REPO_ROOT, "target/idl/raive.json");
const idl = JSON.parse(readFileSync(idlPath, "utf8"));
const programId = new PublicKey(idl.address);

const connection = new Connection(RPC, "confirmed");
const provider = new AnchorProvider(connection, new Wallet(admin), {
  commitment: "confirmed",
});
anchor.setProvider(provider);
const program = new Program(idl, provider);

console.log(`rpc:      ${RPC}`);
console.log(`program:  ${programId.toBase58()}`);
console.log(`admin:    ${admin.publicKey.toBase58()}`);

const adminBalance = await connection.getBalance(admin.publicKey);
console.log(`balance:  ${(adminBalance / 1e9).toFixed(4)} SOL\n`);
if (adminBalance < 0.5e9) {
  console.error("✗ admin has <0.5 SOL — fund the wallet before continuing");
  process.exit(1);
}

/* ─────────────────────────────────────────────── pick or create the test USDC mint */

const mintCachePath = resolve(REPO_ROOT, ".local-secrets", "test-usdc-mint.json");
let usdcMint;
let mintCreated = false;

if (existsSync(mintCachePath)) {
  const cached = JSON.parse(readFileSync(mintCachePath, "utf8"));
  usdcMint = new PublicKey(cached.mint);
  // Sanity: mint must still exist on this RPC (validator might have been wiped).
  const acct = await connection.getAccountInfo(usdcMint);
  if (!acct) {
    console.log(`(cached test USDC ${usdcMint.toBase58().slice(0, 8)}… is gone on this RPC; recreating)`);
    usdcMint = null;
  }
}

if (!usdcMint) {
  usdcMint = await createMint(
    connection,
    admin,
    admin.publicKey,
    null,
    USDC_DECIMALS,
  );
  writeFileSync(
    mintCachePath,
    JSON.stringify({ mint: usdcMint.toBase58(), created: new Date().toISOString() }, null, 2),
  );
  mintCreated = true;
}
console.log(
  `usdc:     ${usdcMint.toBase58()}  ${mintCreated ? "(fresh)" : "(cached)"}\n`,
);

/* ─────────────────────────────────────────────── pick a market to deploy */

if (SLUG) {
  await deployMarket(SLUG);
}

/* ─────────────────────────────────────────────── mint USDC to recipients */

if (RECIPIENTS.length > 0) {
  console.log(`\nminting ${USDC_AMOUNT} USDC to ${RECIPIENTS.length} recipient(s):`);
  for (const r of RECIPIENTS) {
    let pk;
    try {
      pk = new PublicKey(r);
    } catch {
      console.log(`  ✗ ${r}: invalid pubkey`);
      continue;
    }
    const ata = await getOrCreateAssociatedTokenAccount(
      connection, admin, usdcMint, pk,
    );
    await mintTo(
      connection, admin, usdcMint, ata.address, admin,
      USDC_AMOUNT * ONE_USDC,
    );
    console.log(`  ✓ ${pk.toBase58()}`);
  }
}

/* ─────────────────────────────────────────────── always also keep admin funded with USDC */

const adminAta = await getOrCreateAssociatedTokenAccount(
  connection, admin, usdcMint, admin.publicKey,
);
await mintTo(connection, admin, usdcMint, adminAta.address, admin, 10_000n * ONE_USDC);
console.log(`\nadmin USDC ATA topped up (+10,000): ${adminAta.address.toBase58()}`);

if (!SLUG && RECIPIENTS.length === 0) {
  console.log(`\nno --slug or --mint given — only USDC mint setup completed.`);
  console.log(`re-run with --slug <slug> to deploy a market.`);
}

process.exit(0);

/* ─────────────────────────────────────────────── helpers */

async function deployMarket(slug) {
  // Pull the catalog row from the API to get the canonical question text.
  const apiUrl = process.env.RAIVE_API_URL ?? "http://localhost:4000";
  const res = await fetch(`${apiUrl}/v1/markets/${encodeURIComponent(slug)}`);
  if (!res.ok) {
    console.error(`✗ catalog miss: GET /v1/markets/${slug} → ${res.status}`);
    process.exit(1);
  }
  const { market } = await res.json();
  console.log(`\nmarket:   ${market.slug}`);
  console.log(`          "${market.question}"`);

  const qHash = sha256(new TextEncoder().encode(market.question));
  const [marketPda] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("market"), qHash],
    programId,
  );
  const [vaultAuth] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault"), marketPda.toBuffer()],
    programId,
  );
  const vault = getAssociatedTokenAddressSync(usdcMint, vaultAuth, true);

  console.log(`market pda:  ${marketPda.toBase58()}`);

  // Already deployed?
  const existing = await connection.getAccountInfo(marketPda);
  if (existing) {
    console.log(`(already on-chain — skipping create_market)`);
    return;
  }

  // resolution_time must be > now. The catalog's date may be in the past
  // (seed dates were chosen pre-launch); push a fresh window for testing.
  const catalogTs = Math.floor(new Date(market.resolutionTime).getTime() / 1000);
  const now = Math.floor(Date.now() / 1000);
  const resolutionTime =
    catalogTs > now + 60
      ? catalogTs
      : now + 24 * 60 * 60; // default: 24h from now

  const oracleKindArg =
    market.oracleKind === "pyth"
      ? { pyth: {} }
      : { manual: {} };
  const oracleFeed =
    market.oracleKind === "pyth" && market.oracleFeed
      ? new PublicKey(deriveSolanaPubkeyFromHex(market.oracleFeed))
      : PublicKey.default;

  const sig = await program.methods
    .createMarket({
      questionHash: Array.from(qHash),
      oracleKind: oracleKindArg,
      oracleFeed,
      resolutionTime: new BN(resolutionTime),
    })
    .accounts({
      authority: admin.publicKey,
      market: marketPda,
      vaultAuthority: vaultAuth,
      usdcMint,
      vault,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      rent: anchor.web3.SYSVAR_RENT_PUBKEY,
    })
    .rpc();

  console.log(`✓ create_market sig: ${sig}`);
  console.log(`  resolution_time: ${new Date(resolutionTime * 1000).toISOString()}`);

  // Write the on-chain PDA back to the catalog so the API & web app can link
  // off-chain → on-chain without re-deriving every render. Best-effort:
  // failure here doesn't unwind the on-chain create.
  try {
    const apiUrl = process.env.RAIVE_API_URL ?? "http://localhost:4000";
    const updateRes = await fetch(
      `${apiUrl}/v1/markets/${encodeURIComponent(slug)}/on-chain-pubkey`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onChainPubkey: marketPda.toBase58() }),
      },
    );
    if (updateRes.ok) {
      console.log(`✓ catalog updated with on_chain_pubkey`);
    } else {
      console.warn(`! could not update catalog: ${updateRes.status} ${updateRes.statusText}`);
    }
  } catch (err) {
    console.warn(`! catalog update failed: ${err.message ?? err}`);
  }
}

/**
 * Catalog `oracleFeed` for Pyth is a 32-byte hex feed ID (e.g.
 * "0xe62df6c8…"). For demo on local validator we don't actually have the
 * Pyth program, so we just turn that hex into a placeholder Solana pubkey
 * by base58-encoding the same 32 bytes. Real Pyth integration replaces this.
 */
function deriveSolanaPubkeyFromHex(hex) {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = Uint8Array.from(
    clean.match(/.{1,2}/g)?.map((b) => Number.parseInt(b, 16)) ?? [],
  );
  if (bytes.length !== 32) {
    return PublicKey.default;
  }
  return new PublicKey(bytes);
}
