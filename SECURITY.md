# Security Policy

RAIVE is in active development and the on-chain program holds real USDC
collateral while a market is open. Vulnerabilities, even subtle ones, can
move money. We take reports seriously.

## Reporting a vulnerability

**Do not** open a public GitHub issue, PR, or post in any chat for security
issues. Please email [diasmukash01@gmail.com](mailto:diasmukash01@gmail.com)
with:

- A clear description of the issue
- The component affected (Anchor program, API, web client)
- Reproduction steps or a proof-of-concept
- The impact you believe it has

If you'd prefer, you can request our PGP key by replying to an initial
unencrypted email; we'll send it before you share the technical details.

We aim to acknowledge within **48 hours** and have an initial assessment
within **5 business days**.

## Disclosure timeline

- **Day 0** — Report received, acknowledged.
- **Day 1–14** — Triage, fix, internal review.
- **Day 15+** — Coordinated disclosure window. Critical issues affecting
  funds may be patched and deployed before public disclosure; the reporter
  is credited unless they request anonymity.
- **Day 90** — Soft cap on coordinated silence. After 90 days, if the
  issue is unresolved due to circumstances beyond our control, we'll
  discuss a public disclosure plan with the reporter.

## Scope

In scope:

- The Anchor program at [`programs/raive/`](./programs/raive/) — settlement
  math, account constraints, signer checks, vault authority, PDA seeds,
  re-entrancy, integer overflow.
- Authentication flow in [`apps/api/`](./apps/api/) — SIWS verification,
  magic-link tokens, session opacity, CSRF, cookie attributes, rate
  limiting bypasses.
- Persistence in [`packages/core/`](./packages/core/) — token hashing,
  authorization checks, idle-session enforcement.

Out of scope:

- Issues requiring physical access to a user's machine or wallet.
- Findings that depend on a malicious wallet adapter or browser extension
  (the user already has an attacker on their machine).
- DDoS / volumetric attacks against our infrastructure.
- Vulnerabilities in third-party dependencies that we don't expose
  exploitable surface to (please report those upstream).
- Theoretical issues with no demonstrated impact.

## Recognition

We don't run a paid bug bounty yet. Researchers who report valid issues
will be credited in the release notes (or remain anonymous on request)
and listed in a `SECURITY-ACKNOWLEDGEMENTS.md` once we have any.

## Past advisories

None to date.
