# CLAUDE.md

Operating guide for Claude Code sessions in this repo. Read this before
making changes.

## Project

**RAIVE** — dark-pool prediction markets on Solana. Polymarket-equivalent
where bet sizes, sides, and wallet addresses stay encrypted from open to
settlement (Phase 3 brings Umbra/Arcium MPC on top of the Phase 2 vanilla
parimutuel core that lives in `programs/raive/`).

Hackathon target: Colosseum Solana Frontier — submission **May 11, 2026**.

## Layout

```
programs/raive/        Anchor program (Rust). On-chain source of truth.
apps/api/              Hono API — auth, markets catalog, waitlist
apps/web/              Next.js 15 app — landing, signin, portfolio, markets
packages/core/         Domain + services + repos (TS) — shared business logic
packages/db/           Drizzle schema + Neon client
scripts/               Admin tooling (deploy demo market, smoke test, etc.)
tests/                 Anchor program integration tests via solana-bankrun
```

## Untracked working files — DO NOT COMMIT

The following paths are **gitignored on purpose**. They are personal working
notes, scratchpads, AI-assistant context, or assets that aren't part of the
public product. Never `git add -f` them, never reference them from a public
README, and never let their existence shape commit messages or PR
descriptions.

| Path | Why |
|------|-----|
| `docs/` | Internal long-form docs (architecture deep-dives, hackathon prep) |
| `research/` | Competitor breakdowns, protocol research, design exploration |
| `PROGRESS.md` | Running log of what's done / next |
| `CHECKLIST.md` | Personal hackathon checklist |
| `TROUBLESHOOTING.md` | Local debugging notes |
| `NOTES.md`, `SCRATCH.md` | Catch-all scratchpads |
| `raive-logo-*.svg` | Orphan SVG assets; UI uses an inline SVG in `apps/web/src/components/logo.tsx` |
| `.local-secrets/` | **Sensitive.** Admin keypair, test USDC mint cache, anything signed |
| `.claude/` | Claude Code session state (lock files, scheduled tasks) |
| `target/`, `.anchor/`, `test-ledger/` | Rust / Anchor / Solana build & state |

If a working note has been around long enough to need versioning, **promote
it to public docs first** (a real `README.md` section, an ADR in `docs/adr/`
that gets explicitly added, or a wiki page) — don't just `git add` it.

## Verification before reporting work as done

These are the commands I run to confirm a change is safe to commit:

```bash
pnpm --filter @raive/web type-check
pnpm --filter @raive/api type-check
pnpm --filter @raive/core type-check
pnpm --filter @raive/db type-check
pnpm test:program        # Anchor program integration tests (bankrun)
```

For Rust changes (program logic, account constraints):

```bash
cd programs/raive && cargo check     # quick syntax/borrow check
anchor build                          # full BPF build before deploy
```

## On-chain artefacts

- Program ID: `U2T6CwhncjYFApEjZevWkxFovMM1PkzbNwQT9WMcjQ2`
- Cluster: Solana devnet (also works against `solana-test-validator`)
- Admin keypair lives at `.local-secrets/admin-keypair.json` (gitignored)

The IDL hash is part of the program ID. Renaming an account, removing a
variant, or reordering fields changes the discriminator — that's a
**breaking redeploy**, not a refactor. Treat `programs/raive/src/state.rs`
and instruction signatures as effectively frozen unless you intend to
redeploy and update every dependent client.

## House style

- TypeScript: no comments unless the *why* is non-obvious. Don't restate
  what the code already says. Keep section dividers out — blank lines work.
- Rust: same. Per-field doc-comments only when the type alone doesn't
  convey the constraint (e.g. "USDC mint pinned at creation").
- No tutorial-style step numbering (`// 1. Pull collateral...`). The code's
  own structure conveys the steps.
- Tailwind v4 class warnings (`bg-[var(--x)]` vs `bg-(--x)`) are advisory
  and ignored — both forms compile correctly.
