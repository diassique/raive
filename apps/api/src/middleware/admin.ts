import type { MiddlewareHandler } from "hono";
import {
  ForbiddenError,
  UnauthorizedError,
  type SessionService,
} from "@raive/core";
import { readSessionCookie } from "./cookies";

/**
 * Gates admin-only routes behind a wallet whitelist.
 *
 * Order of checks:
 *   1. Valid session token (cookie or Bearer) — otherwise 401.
 *   2. Session subject is a `wallet` (not magic-link/email) — otherwise 403.
 *   3. Wallet pubkey is in the `ADMIN_PUBKEYS` whitelist — otherwise 403.
 *
 * Whitelist is configured via env. Empty whitelist => all writes are denied,
 * which is the secure default (deploy-demo-market script won't work until
 * the operator explicitly allows their admin keypair's pubkey).
 */
export function createAdminAuthMiddleware(deps: {
  sessionService: SessionService;
  adminPubkeys: readonly string[];
}): MiddlewareHandler {
  const allowed = new Set(deps.adminPubkeys);

  return async (c, next) => {
    const fromCookie = readSessionCookie(c);
    const fromHeader = extractBearer(c.req.header("Authorization"));
    const token = fromCookie ?? fromHeader;
    if (!token) throw new UnauthorizedError("Missing session token");

    const ctx = await deps.sessionService.authenticate(token);
    if (!ctx) throw new UnauthorizedError("Invalid or expired session");

    if (ctx.subjectKind !== "wallet") {
      throw new ForbiddenError(
        "Admin routes require a wallet session — magic-link sessions are read-only",
      );
    }

    if (allowed.size === 0) {
      throw new ForbiddenError(
        "Admin endpoints are disabled (ADMIN_PUBKEYS is empty)",
      );
    }

    if (!allowed.has(ctx.subjectValue)) {
      throw new ForbiddenError("Wallet is not in the admin whitelist");
    }

    c.set("auth", ctx);
    await next();
  };
}

function extractBearer(header: string | undefined): string | null {
  if (!header) return null;
  const m = header.match(/^Bearer\s+(\S+)\s*$/i);
  return m ? m[1] : null;
}
