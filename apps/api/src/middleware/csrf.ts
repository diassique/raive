import type { MiddlewareHandler } from "hono";
import { ForbiddenError } from "@raive/core";
import { readCsrfCookie } from "./cookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_HEADER = "x-csrf-token";

// CSRF: trusted-origin check + double-submit cookie. Cross-origin attackers
// can't read our `raive.csrf` cookie (same-origin policy) so they can't forge
// the X-CSRF-Token header. SameSite=Strict on the session cookie is a
// redundant second line of defence.
export function createCsrfMiddleware(opts: {
  allowedOrigins: readonly string[];
}): MiddlewareHandler {
  const allowed = new Set(opts.allowedOrigins);

  return async (c, next) => {
    if (SAFE_METHODS.has(c.req.method)) {
      await next();
      return;
    }

    const origin = c.req.header("origin");
    if (!origin || !allowed.has(origin)) {
      throw new ForbiddenError("CSRF: origin rejected");
    }

    const cookie = readCsrfCookie(c);
    const header = c.req.header(CSRF_HEADER);
    if (!cookie || !header || !timingSafeEqual(cookie, header)) {
      throw new ForbiddenError("CSRF: token mismatch");
    }

    await next();
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}
