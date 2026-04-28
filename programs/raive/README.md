# `raive` — Anchor program

Phase-2 vanilla parimutuel logic for RAIVE prediction markets. Encryption
(Umbra/Arcium) layers on top in Phase 3 — `bet` becomes `shielded_bet` with
encrypted commitments, but the surrounding pool/settlement math doesn't change.

## Verified locally

- `cargo +1.88.0 check` — passes (no errors)
- `cargo +1.88.0 clippy` — passes (no warnings on our code)
- Toolchain pinned in [`rust-toolchain.toml`](../../rust-toolchain.toml) at the
  repo root to avoid the rustc-1.93 + Anchor 0.30 stack-overflow on Windows-MSVC.

What's NOT verified yet (requires Solana toolchain you'll install):
- BPF compile via `cargo build-sbf` / `anchor build`
- IDL generation
- On-chain bankrun integration test (needs the IDL produced by `anchor build`)

## Instructions

| Instruction      | Caller            | Effect                                                           |
|------------------|-------------------|------------------------------------------------------------------|
| `create_market`  | admin (`authority`) | Opens a YES/NO market, initialises USDC vault                   |
| `place_bet`      | any bettor          | Pulls USDC from bettor, picks side, records `Bet` PDA           |
| `settle_manual`  | admin               | Marks the outcome (manual oracle path)                          |
| `claim`          | winning bettor      | Pulls parimutuel share from vault, marks `Bet.redeemed`         |
| `void_market`    | admin               | Invalidates a market, switches state to `Voided`                |
| `refund`         | any bettor          | Pulls 1:1 stake back from a voided market                       |

## State

- `Market` — PDA at `["market", question_hash]`. Question text lives in our
  Postgres; `question_hash = SHA-256(canonical question text)`.
- `Bet` — PDA at `["bet", market.key(), bettor.key()]`. One bet per
  `(market, bettor)` for V1.
- Vault — associated USDC token account owned by the
  `["vault", market.key()]` PDA. The program is the only signer that can
  move funds out.

## Math

Parimutuel:

```
payout = bet.amount * total_pool / winning_pool
```

`bet.amount * total_pool` overflows u64 above ~$18B notionals, so the
`claim` handler does the multiplication in u128 before narrowing back.

## Setup (Windows → use WSL2)

Native Windows host can run `cargo check` / `clippy` (handy for IDE warnings)
once you have the pinned toolchain — `rustup toolchain install 1.88.0 --profile
minimal --component clippy` covers it. But for `anchor build` / `anchor deploy`
you need the Solana toolchain, which only ships smoothly on Linux/macOS. Use
WSL2:

```bash
# 1. Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 2. Solana CLI (1.18 or 2.x — pick what matches Anchor 0.30.1)
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"

# 3. Anchor via avm
cargo install --git https://github.com/coral-xyz/anchor avm --locked
avm install 0.30.1
avm use 0.30.1

# 4. Generate a deploy keypair if you don't have one
solana-keygen new --no-bip39-passphrase
solana config set --url devnet
solana airdrop 2
```

## Build

```bash
# from repo root
anchor build
```

`anchor build` generates:

- `target/deploy/raive.so`             — compiled program
- `target/deploy/raive-keypair.json`   — program-id keypair (KEEP THIS)
- `target/idl/raive.json`              — IDL the TS client + tests consume
- `target/types/raive.ts`              — typed bindings

## Wire up the program ID

After the first `anchor build`, copy the freshly-generated program ID:

```bash
solana address -k target/deploy/raive-keypair.json
# e.g. → 8wfp3JjF6FxEMDx5p6jbFMZdR5ZSpopCSx9DCmvBP4nv
```

Replace the placeholder in two files:

- `programs/raive/src/lib.rs` → `declare_id!("…")`
- `Anchor.toml` → `[programs.localnet]` and `[programs.devnet]`

Then rebuild: `anchor build`. Now the IDL has the correct address baked in.

## Test

Fast LiteSVM tests via `solana-bankrun` (no validator needed):

```bash
pnpm test:program
```

Slower full-validator path (boots a local validator):

```bash
anchor test
```

## Deploy to devnet

```bash
solana airdrop 5                        # need ~3-4 SOL for first deploy
anchor deploy --provider.cluster devnet
```

Copy the program ID into `apps/api/.env` and `apps/web/.env.local`:

```
RAIVE_PROGRAM_ID=8wfp3JjF6FxEMDx5p6jbFMZdR5ZSpopCSx9DCmvBP4nv
NEXT_PUBLIC_RAIVE_PROGRAM_ID=8wfp3JjF6FxEMDx5p6jbFMZdR5ZSpopCSx9DCmvBP4nv
```
