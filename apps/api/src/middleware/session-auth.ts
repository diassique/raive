import type { Context, MiddlewareHandler } from "hono";
import {
  UnauthorizedError,
  type AuthContext,
  type SessionService,
} from "@raive/core";
import { readSessionCookie } from "./cookies";

declare module "hono" {
  interface ContextVariableMap {
    auth: AuthContext;
  }
}

function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
}

// Cookie wins if both are present (web UI). Bearer header is for
// server-to-server / SDK callers.
function extractToken(c: Context): string | null {
  const fromCookie = readSessionCookie(c);
  if (fromCookie) return fromCookie;
  return extractBearerToken(c.req.header("Authorization"));
}

export function createSessionAuthMiddleware(deps: {
  sessionService: SessionService;
}): MiddlewareHandler {
  return async (c, next) => {
    const token = extractToken(c);
    if (!token) throw new UnauthorizedError("Missing session token");
    const ctx = await deps.sessionService.authenticate(token);
    if (!ctx) throw new UnauthorizedError("Invalid or expired session");
    c.set("auth", ctx);
    await next();
  };
}

/** Sets `auth` if a valid session exists; never throws. */
export function createOptionalSessionAuthMiddleware(deps: {
  sessionService: SessionService;
}): MiddlewareHandler {
  return async (c, next) => {
    const token = extractToken(c);
    if (token) {
      const ctx = await deps.sessionService.authenticate(token);
      if (ctx) c.set("auth", ctx);
    }
    await next();
  };
}
