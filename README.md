# RAIVE

> Prediction markets on Solana, settled in USDC, with a privacy roadmap.

[![ci](https://github.com/diassique/raive/actions/workflows/ci.yml/badge.svg)](https://github.com/diassique/raive/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue?style=flat-square)](./LICENSE)
[![Solana](https://img.shields.io/badge/Solana-devnet-9945FF?style=flat-square)](https://solana.com)
[![Anchor 0.32](https://img.shields.io/badge/Anchor-0.32-blue?style=flat-square)](https://www.anchor-lang.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=flat-square)](https://nextjs.org)
[![Hono](https://img.shields.io/badge/Hono-4-orange?style=flat-square)](https://hono.dev)

---

Today, RAIVE is a working parimutuel YES/NO market: an Anchor program that escrows USDC, splits a pool, and settles to the winning side. A typed TS client, a Hono API for the catalog and auth, and a Next.js front-end that takes a bet from wallet click to confirmed transaction in three calls.

The privacy layer (Umbra-shielded deposits, Arcium MPC for encrypted commitments, unlinkable payouts) is what RAIVE is building toward — the on-chain core deliberately keeps that surface small so the encryption layer can fold in without redesigning settlement.

## Architecture

```
                ┌────────────────────────────────────────────────────┐
                │                    apps/web                        │
                │     Next.js 15 · React 19 · Tailwind v4 · Geist    │
                │                                                    │
                │   wallet-adapter ──┐         ┌── @raive/api fetch  │
                └──────┬─────────────┼─────────┼──────────┬──────────┘
                       │             │         │          │
              SIWS / signMessage     │         │   HttpOnly cookie
                       │             │         │          │
                       ▼             ▼         ▼          ▼
              ┌──────────────────────────────────────────────────┐
              │                  apps/api                        │
              │           Hono · Zod · Drizzle · Neon            │
              │                                                  │
              │  /v1/auth/{siws,magic-link}  /v1/markets         │
              │  /v1/session                 /v1/waitlist        │
              └─────────────┬──────────────────────────┬─────────┘
                            │                          │
                            │      packages/core       │
                            │ services · ports · repos │
                            │                          │
                            ▼                          ▼
                   ┌────────────────┐         ┌───────────────────┐
                   │   Postgres     │         │  Solana program   │
                   │  (Neon, drz)   │         │   programs/raive  │
                   │                │         │                   │
                   │ markets · auth │         │  USDC vault PDA   │
                   │ waitlist · …   │         │  Market · Bet     │
                   └────────────────┘         └───────────────────┘
```

The Postgres mirror is the **catalog** (slugs, descriptions, oracle kind, resolution time) — discoverable and indexable. The Anchor program is the **source of truth** for pools and outcomes. The two never drift because the Anchor PDA is keyed on `SHA-256(question_text)` — given the same question string, both sides derive the same identity.

## Stack

| Layer | What |
|---|---|
| **On-chain** | Solana + Anchor 0.32, Rust 1.89, SPL Token, Token-2022 (planned) |
| **API** | Hono 4 (Node), Zod, Drizzle ORM, Neon serverless Postgres |
| **Web** | Next.js 15, React 19, Tailwind CSS v4, Geist + Geist Mono, lucide-react |
| **Auth** | Sign-in-with-Solana (ed25519, `@noble/curves`) + magic-link email |
| **Sessions** | Opaque tokens, SHA-256 at rest, HttpOnly + Secure + SameSite=Strict cookies, CSRF double-submit |
| **Tooling** | pnpm 10, Turbo, TypeScript 6, ts-mocha, solana-bankrun (LiteSVM tests) |

## Layout

```
programs/raive/        Anchor program — Market, Bet, vault PDA
  src/instructions/    create_market, place_bet, settle_manual, claim,
                       void_market, refund
apps/api/              Hono service — auth, catalog, waitlist, sessions
  src/middleware/      cookies, csrf, rate-limit, security-headers, session-auth
apps/web/              Next.js app — landing, /signin, /portfolio, /markets
  src/components/      market-card, header-auth (portal-rendered), wallet-buttons
  src/lib/             api client, wallet provider, raive-program (typed Anchor)
packages/core/         Domain — services, ports, repositories, errors
packages/db/           Drizzle schema + Neon client + seed
scripts/               deploy-demo-market, smoke-test-raive, generate-raive-idl
tests/                 Anchor program integration tests (solana-bankrun)
```

## Quick start

**Prereqs:** Node 22+, pnpm 10, Rust 1.89 + Solana CLI 3.1 + Anchor 0.32 (use WSL2 on Windows for the Solana toolchain), a Neon Postgres URL.

```bash
# clone & install
git clone https://github.com/diassique/raive.git
cd raive
pnpm install

# database
cp packages/db/.env.example packages/db/.env   # set DATABASE_URL
pnpm --filter @raive/db drizzle:push           # apply schema
pnpm --filter @raive/db tsx src/seed.ts        # seed catalog markets

# api + web
cp apps/api/.env.example apps/api/.env         # set DATABASE_URL
cp apps/web/.env.example apps/web/.env.local
pnpm dev                                        # api → :4000, web → :3000
```

For on-chain:

```bash
# build the Anchor program (or use the IDL generator if anchor-syn is broken)
anchor build
node scripts/sync-raive-artifacts.mjs           # mirror IDL + types into web

# deploy a demo market on local validator
solana-test-validator --reset --bpf-program ./target/deploy/raive-keypair.json ./target/deploy/raive.so &
node scripts/deploy-demo-market.mjs --slug btc-150k-may10-2026

# end-to-end smoke
node scripts/smoke-test-raive.mjs

# bankrun integration tests (no validator needed)
pnpm test:program
```

## The on-chain program

Six instructions, two PDA accounts, no admin honeypots.

| Ix | Caller | Effect |
|---|---|---|
| `create_market` | authority | Opens a YES/NO market; spawns a USDC vault owned by `["vault", market]` PDA |
| `place_bet` | bettor | Pulls USDC into the vault; mints a `Bet` PDA at `["bet", market, bettor]` |
| `settle_manual` | authority | After `resolution_time`: sets outcome (YES/NO) |
| `claim` | bettor | If on the winning side: pays out `stake * total_pool / winning_pool` (u128 intermediate to dodge u64 overflow). Marks `bet.redeemed = true` *before* the CPI |
| `void_market` | authority | Cancels a market (bad oracle, ambiguous outcome) |
| `refund` | bettor | Pulls back 1:1 stake from a voided market |

Bets after `resolution_time` are rejected even if `settle_*` hasn't fired — a late bettor can't snipe a known outcome between resolution and settlement.

The deployed program ID is committed to source: `6bsQMbV4DweZ9XnGD1dcZMnVbSJD8a6XTPwo2MPoxLQt` (devnet).

## Auth model

- **Sign-in-with-Solana** (SIWS): server issues a single-use nonce → wallet signs the canonical message → server verifies the ed25519 signature against the claimed pubkey → consumes the nonce → mints an opaque session token.
- **Magic-link email** as a fallback: SHA-256-hashed token persisted, single-use, 15-minute TTL.
- **Sessions** are 32-byte random base64url strings. The plaintext leaves the server exactly once via `Set-Cookie` (HttpOnly + Secure in prod + SameSite=Strict). Only `SHA-256(token)` is persisted, so a DB leak surrenders no live sessions.
- **CSRF** is enforced by Origin allowlist + double-submit cookie (constant-time compared) on every state-changing request.
- Two independent expiries kill a session: absolute (30d default) **or** idle (7d default). Whichever trips first wins.

A minimal in-process janitor sweeps expired sessions, idle sessions, magic-link tokens, and SIWS nonces every hour. It moves to a dedicated worker once the API scales past one instance.

## API surface

```
GET    /health
POST   /v1/waitlist
GET    /v1/waitlist/count

POST   /v1/auth/siws/challenge        wallet → nonce + canonical message
POST   /v1/auth/siws/verify           wallet + signature → session cookie
POST   /v1/auth/magic-link/request    email → 202 (always, no enumeration)
POST   /v1/auth/magic-link/verify     token → session cookie

GET    /v1/markets                    list with snapshots
GET    /v1/markets/:slug              single market
POST   /v1/markets                    admin-only (gating TBD)
POST   /v1/markets/:id/status         admin-only (gating TBD)

GET    /v1/session                    who am I
POST   /v1/session/revoke             sign out
```

Every error returns the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { ... } } }
```

## Why parimutuel (and not order-book)

Parimutuel pools have one degree of freedom (`yes_pool / no_pool`), so settlement is a single division. Every bettor on the winning side gets the same odds: their share of the pool, times the loser's pool. Order-books need market-makers, on-chain matching, and partial-fill bookkeeping — useful at billion-dollar scale, overkill for the encryption work that's actually interesting here. Polymarket-class UX without the matching engine.

## Privacy roadmap

The encryption layer is what RAIVE is building toward. **Not yet shipped.** The plan, in order of risk:

1. **Token-2022 Confidential** — wrap USDC into a confidential SPL balance for shielded deposits/withdrawals.
2. **Umbra SDK** — unlinkable transfers between deposit and exit addresses.
3. **Arcium MPC** — `place_bet` becomes `shielded_bet` with encrypted side + amount, settled inside an MPC circuit. Pool accounting (yes_pool, no_pool) becomes encrypted aggregates the program can still settle deterministically against a Pyth proof.

The Phase 2 surface deliberately stops where Phase 3 picks up: pool/settlement math is independent of how `place_bet` arrived.

## Dev workflow

```bash
pnpm dev                                  # api + web in parallel
pnpm kill:dev                             # nukes :3000 and :4000

pnpm --filter @raive/web type-check       # run per-workspace
pnpm type-check                           # everything via turbo

pnpm test:program                         # bankrun integration tests
node scripts/smoke-test-raive.mjs         # full happy-path on local validator

cd programs/raive && cargo check          # quick Rust syntax / borrow check
anchor build                              # full BPF compile
```

## License

[Apache License 2.0](./LICENSE) — patent grant included, trademark explicitly reserved (Section 6: derivative works can use the code, not the "RAIVE" name).

Copyright 2026 Dias Mukash.
