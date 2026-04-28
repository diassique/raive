import type { Context, MiddlewareHandler } from "hono";
import { RateLimitError, type RateLimiter } from "@raive/core";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  keyFn?: (c: Context) => string;
}

// Trust `x-forwarded-for` only behind a load balancer that strips
// client-supplied copies. Configure the proxy accordingly in prod.
function defaultKey(c: Context): string {
  const auth = c.get("auth");
  if (auth) return `${auth.subjectKind}:${auth.subjectValue}`;
  const forwarded = c.req.header("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "unknown";
  return `ip:${ip}`;
}

export function createRateLimitMiddleware(
  rateLimiter: RateLimiter,
  options: RateLimitOptions,
): MiddlewareHandler {
  const getKey = options.keyFn ?? defaultKey;
  return async (c, next) => {
    const key = `${c.req.path}:${getKey(c)}`;
    const result = await rateLimiter.check(key, options.limit, options.windowMs);

    c.header("X-RateLimit-Limit", options.limit.toString());
    c.header("X-RateLimit-Remaining", result.remaining.toString());
    c.header("X-RateLimit-Reset", Math.ceil(result.resetAt / 1000).toString());

    if (!result.allowed) {
      const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
      c.header("Retry-After", retryAfter.toString());
      throw new RateLimitError();
    }

    await next();
  };
}
