import type { MiddlewareHandler } from "hono";

// Defence-in-depth headers on every response. CSP lives in the Next.js app
// (the API never serves HTML). HSTS is gated to prod since it's HTTPS-only.
export function createSecurityHeadersMiddleware(opts: {
  isProduction: boolean;
}): MiddlewareHandler {
  return async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
    if (opts.isProduction) {
      c.header(
        "Strict-Transport-Security",
        "max-age=63072000; includeSubDomains; preload",
      );
    }
  };
}
