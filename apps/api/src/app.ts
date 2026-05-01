import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { createContainer } from "./container";
import { createAdminAuthMiddleware } from "./middleware/admin";
import { createCsrfMiddleware } from "./middleware/csrf";
import { onError } from "./middleware/error-handler";
import { createRateLimitMiddleware } from "./middleware/rate-limit";
import { createSecurityHeadersMiddleware } from "./middleware/security-headers";
import { createSessionAuthMiddleware } from "./middleware/session-auth";
import { healthRoute } from "./routes/health";
import { createAuthRoute } from "./routes/auth";
import { createBetsRoute } from "./routes/bets";
import { createMarketsRoute } from "./routes/markets";
import { createSessionRoute } from "./routes/session";
import { createWaitlistRoute } from "./routes/waitlist";

export const container = createContainer();

const { config, services, infra } = container;

const sessionAuth = createSessionAuthMiddleware({
  sessionService: services.sessions,
});

const adminAuth = createAdminAuthMiddleware({
  sessionService: services.sessions,
  adminPubkeys: config.adminPubkeys,
});

const csrfGuard = createCsrfMiddleware({
  allowedOrigins: config.corsOrigins,
});

const securityHeaders = createSecurityHeadersMiddleware({
  isProduction: config.isProduction,
});

const rateLimit = {
  auth: createRateLimitMiddleware(infra.rateLimiter, {
    limit: config.RATE_LIMIT_AUTH_PER_MINUTE,
    windowMs: 60_000,
  }),
  read: createRateLimitMiddleware(infra.rateLimiter, {
    limit: config.RATE_LIMIT_READ_PER_MINUTE,
    windowMs: 60_000,
  }),
  write: createRateLimitMiddleware(infra.rateLimiter, {
    limit: config.RATE_LIMIT_WRITE_PER_MINUTE,
    windowMs: 60_000,
  }),
};

export const app = new Hono();

app.use("*", logger());
app.use("*", securityHeaders);
app.use(
  "*",
  cors({
    origin: config.corsOrigins,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    exposeHeaders: ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset"],
  }),
);
app.onError(onError);

app.route("/", healthRoute);

// Auth (SIWS + magic-link) — unauthenticated by design; defended by Origin
// check, aggressive rate limit, and the flows being self-authenticating
// (ed25519 signature / single-use email token).
app.use("/v1/auth/*", rateLimit.auth);
app.route(
  "/",
  createAuthRoute({ auth: services.auth, isProduction: config.isProduction }),
);

// Waitlist — public POST. No session means no CSRF target; CORS + rate limit
// are the only defences and that's enough.
app.use("/v1/waitlist", rateLimit.write);
app.use("/v1/waitlist/*", rateLimit.read);
app.route("/", createWaitlistRoute({ waitlist: services.waitlist }));

// Markets — public reads, admin-gated writes (whitelist via ADMIN_PUBKEYS).
app.use("/v1/markets", rateLimit.read);
app.use("/v1/markets/*", rateLimit.read);
app.route(
  "/",
  createMarketsRoute({ markets: services.markets, adminAuth }),
);

// Bets — POST /v1/markets/:slug/bets (record after on-chain place_bet),
// GET /v1/me/bets (authenticated user's history). Both authenticated.
app.use("/v1/markets/*/bets", rateLimit.write);
app.use("/v1/markets/*/bets", csrfGuard);
app.use("/v1/me/bets", rateLimit.read);
app.route("/", createBetsRoute({ bets: services.bets, sessionAuth }));

// Session — GET is idempotent so no CSRF; mutators gated by csrfGuard.
app.use("/v1/session", rateLimit.read);
app.use("/v1/session/*", rateLimit.write);
app.use("/v1/session/*", csrfGuard);
app.route(
  "/",
  createSessionRoute({
    sessionService: services.sessions,
    sessionAuth,
    isProduction: config.isProduction,
  }),
);
