// End-to-end smoke test against a running local validator.
//
// Walks the full happy path:
//   1. create_market
//   2. place_bet (Alice $40 YES, Bob $10 NO)
//   3. settle_manual (admin → YES wins)
//   4. claim (Alice winner, takes $50)
//   5. losing-side claim (Bob NO) — must reject with `LosingSide`
//   6. double-claim (Alice again) — must reject with `AlreadyRedeemed`
//
// Assumes:
//   - `solana-test-validator --reset --bpf-program <id> raive.so` is running
//   - `solana config set --url http://localhost:8899`
//   - `solana airdrop` has put SOL on the default wallet
//
// Run: node scripts/smoke-test-raive.mjs

import * as anchor from "@coral-xyz/anchor";
import {
  Keypair,
  PublicKey,
  Connection,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  mintTo,
  getOrCreateAssociatedTokenAccount,
  getAccount,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// CJS interop quirk — when anchor is loaded under Node ESM, named exports
// land on `anchor.default` instead of `anchor` itself for some bundling
// configurations. Try both.
const a = anchor.default ?? anchor;
const { BN, AnchorProvider, Program, Wallet } = a;

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");

const IDL_PATH = join(REPO_ROOT, "target", "idl", "raive.json");
// Two valid keypair locations — first match wins:
//   1. project-local copy at .local-secrets/admin-keypair.json (handy when
//      validator runs in WSL but smoke runs from Windows host)
//   2. the standard ~/.config/solana/id.json (same shell as validator)
const ADMIN_KEYPAIR_PATH = [
  join(REPO_ROOT, ".local-secrets", "admin-keypair.json"),
  join(homedir(), ".config", "solana", "id.json"),
].find(existsSync);
if (!ADMIN_KEYPAIR_PATH) {
  console.error(
    "no admin keypair found. expected one of:\n" +
    `  ${join(REPO_ROOT, ".local-secrets", "admin-keypair.json")}\n` +
    `  ${join(homedir(), ".config", "solana", "id.json")}\n` +
    "(generate via: solana-keygen new -o ./.local-secrets/admin-keypair.json)",
  );
  process.exit(1);
}
const RPC_URL = process.env.RAIVE_RPC_URL || "http://localhost:8899";

const ONE_USDC = 1_000_000n;

const fail = (msg) => { console.error("✗", msg); process.exit(1); };
const ok = (msg) => console.log("✓", msg);

/* ─────────────────────────────────────────────── helpers */

function loadKeypair(path) {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
}

function questionHash(text) {
  return createHash("sha256").update(text).digest();
}

function marketPda(programId, qHash) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("market"), qHash],
    programId,
  );
}

function vaultAuthorityPda(programId, market) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), market.toBuffer()],
    programId,
  );
}

function betPda(programId, market, bettor) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("bet"), market.toBuffer(), bettor.toBuffer()],
    programId,
  );
}

async function airdropAndConfirm(connection, to, lamports) {
  const sig = await connection.requestAirdrop(to, lamports);
  const bh = await connection.getLatestBlockhash();
  await connection.confirmTransaction({ signature: sig, ...bh }, "confirmed");
}

/* ─────────────────────────────────────────────── run */

async function main() {
  console.log(`smoke @ ${RPC_URL}\n`);

  const idl = JSON.parse(readFileSync(IDL_PATH, "utf8"));
  const programId = new PublicKey(idl.address);

  const admin = loadKeypair(ADMIN_KEYPAIR_PATH);
  const connection = new Connection(RPC_URL, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(admin), {
    commitment: "confirmed",
  });
  anchor.setProvider(provider);

  const program = new Program(idl, provider);

  const adminBalance = await connection.getBalance(admin.publicKey);
  ok(`admin: ${admin.publicKey.toBase58()} (${(adminBalance / LAMPORTS_PER_SOL).toFixed(2)} SOL)`);

  // Generate fresh players each run so smoke is idempotent.
  const alice = Keypair.generate();
  const bob = Keypair.generate();
  await airdropAndConfirm(connection, alice.publicKey, 2 * LAMPORTS_PER_SOL);
  await airdropAndConfirm(connection, bob.publicKey, 2 * LAMPORTS_PER_SOL);
  ok(`alice: ${alice.publicKey.toBase58().slice(0, 16)}…`);
  ok(`bob:   ${bob.publicKey.toBase58().slice(0, 16)}…`);

  // Test USDC mint (6 decimals like real USDC).
  const usdcMint = await createMint(connection, admin, admin.publicKey, null, 6);
  ok(`usdc:  ${usdcMint.toBase58().slice(0, 16)}…`);

  // Fund both bettors with 100 USDC each.
  for (const player of [alice, bob]) {
    const ata = await getOrCreateAssociatedTokenAccount(
      connection, admin, usdcMint, player.publicKey,
    );
    await mintTo(connection, admin, usdcMint, ata.address, admin, 100n * ONE_USDC);
  }

  // Unique question per run so PDAs don't collide.
  const qText = `BTC > $150K [smoke ${randomBytes(4).toString("hex")}]`;
  const qHash = questionHash(qText);
  const [market] = marketPda(programId, qHash);
  const [vaultAuthority] = vaultAuthorityPda(programId, market);
  const vault = getAssociatedTokenAddressSync(usdcMint, vaultAuthority, true);

  const resolutionTime = Math.floor(Date.now() / 1000) + 30; // wait window

  /* ─── 1. create_market */
  await program.methods
    .createMarket({
      questionHash: Array.from(qHash),
      oracleKind: { manual: {} },
      oracleFeed: PublicKey.default,
      resolutionTime: new BN(resolutionTime),
    })
    .accounts({
      authority: admin.publicKey,
      market,
      vaultAuthority,
      usdcMint,
      vault,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      rent: anchor.web3.SYSVAR_RENT_PUBKEY,
    })
    .rpc();
  ok(`create_market: ${market.toBase58().slice(0, 16)}…`);

  /* ─── 2. place_bet — Alice $40 YES, Bob $10 NO */
  const aliceAta = getAssociatedTokenAddressSync(usdcMint, alice.publicKey);
  const [aliceBet] = betPda(programId, market, alice.publicKey);
  await program.methods
    .placeBet({ yes: {} }, new BN(40n * ONE_USDC))
    .accounts({
      bettor: alice.publicKey,
      market,
      vault,
      bettorTokenAccount: aliceAta,
      bet: aliceBet,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([alice])
    .rpc();
  ok(`place_bet: alice 40 USDC YES`);

  const bobAta = getAssociatedTokenAddressSync(usdcMint, bob.publicKey);
  const [bobBet] = betPda(programId, market, bob.publicKey);
  await program.methods
    .placeBet({ no: {} }, new BN(10n * ONE_USDC))
    .accounts({
      bettor: bob.publicKey,
      market,
      vault,
      bettorTokenAccount: bobAta,
      bet: bobBet,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([bob])
    .rpc();
  ok(`place_bet: bob   10 USDC NO`);

  const after = await program.account.market.fetch(market);
  if (BigInt(after.yesPool.toString()) !== 40n * ONE_USDC) fail(`yes_pool wrong`);
  if (BigInt(after.noPool.toString()) !== 10n * ONE_USDC) fail(`no_pool wrong`);
  ok(`pools: yes=40 no=10 (verified on-chain)`);

  const vaultAfterBets = await getAccount(connection, vault);
  if (vaultAfterBets.amount !== 50n * ONE_USDC) fail(`vault wrong: ${vaultAfterBets.amount}`);
  ok(`vault: 50 USDC (full pool escrowed)`);

  /* ─── 3. wait past resolution_time (use validator's clock, not wall clock —
   *      a freshly-spawned local validator's Clock::unix_timestamp can drift
   *      a few seconds behind real time before it catches up).             */
  process.stdout.write("    waiting for cluster clock to pass resolution_time…");
  while (true) {
    const slot = await connection.getSlot();
    const blockTime = await connection.getBlockTime(slot);
    if (blockTime !== null && blockTime >= resolutionTime + 1) break;
    process.stdout.write(".");
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log(" ok");
  await program.methods
    .settleManual({ yes: {} })
    .accounts({ authority: admin.publicKey, market })
    .rpc();
  const settled = await program.account.market.fetch(market);
  if (!("settled" in settled.status)) fail(`status: ${JSON.stringify(settled.status)}`);
  if (!("yes" in settled.outcome)) fail(`outcome: ${JSON.stringify(settled.outcome)}`);
  ok(`settle_manual: outcome=YES`);

  /* ─── 4. Alice claims (winner) */
  const aliceBefore = (await getAccount(connection, aliceAta)).amount;
  await program.methods
    .claim()
    .accounts({
      bettor: alice.publicKey,
      market,
      bet: aliceBet,
      vault,
      vaultAuthority,
      bettorTokenAccount: aliceAta,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .signers([alice])
    .rpc();
  const aliceAfter = (await getAccount(connection, aliceAta)).amount;
  const payout = aliceAfter - aliceBefore;
  if (payout !== 50n * ONE_USDC) fail(`alice payout wrong: ${payout} (want 50_000_000)`);
  ok(`claim: alice +50 USDC (her stake + bob's loss)`);

  const vaultAfterClaim = await getAccount(connection, vault);
  if (vaultAfterClaim.amount !== 0n) fail(`vault not drained: ${vaultAfterClaim.amount}`);
  ok(`vault: 0 USDC (drained)`);

  /* ─── 5. Bob's losing-side claim must reject */
  let bobRejected = false;
  try {
    await program.methods
      .claim()
      .accounts({
        bettor: bob.publicKey,
        market,
        bet: bobBet,
        vault,
        vaultAuthority,
        bettorTokenAccount: bobAta,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([bob])
      .rpc();
  } catch (err) {
    bobRejected = String(err).includes("LosingSide");
  }
  if (!bobRejected) fail(`bob's losing-side claim was NOT rejected with LosingSide`);
  ok(`losing claim: bob rejected (LosingSide)`);

  /* ─── 6. Alice double-claim must reject */
  let doubleRejected = false;
  try {
    await program.methods
      .claim()
      .accounts({
        bettor: alice.publicKey,
        market,
        bet: aliceBet,
        vault,
        vaultAuthority,
        bettorTokenAccount: aliceAta,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([alice])
      .rpc();
  } catch (err) {
    doubleRejected = String(err).includes("AlreadyRedeemed");
  }
  if (!doubleRejected) fail(`alice's double-claim was NOT rejected with AlreadyRedeemed`);
  ok(`double claim: alice rejected (AlreadyRedeemed)`);

  console.log("\n✓✓✓ all 6 stages passed");
}

main().catch((err) => {
  console.error("\n✗ smoke failed:", err);
  process.exit(1);
});
