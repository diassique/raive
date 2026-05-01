import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createMarketInput,
  listMarketsQuery,
  marketStatusSchema,
  setOnChainPubkeyInput,
  type MarketService,
} from "@raive/core";
import { z } from "zod";

export function createMarketsRoute(deps: {
  markets: MarketService;
  adminAuth: MiddlewareHandler;
}) {
  const route = new Hono();

  // Public read endpoints — no auth.
  route.get("/v1/markets", zValidator("query", listMarketsQuery), async (c) => {
    const markets = await deps.markets.list(c.req.valid("query"));
    return c.json({ markets });
  });

  route.get("/v1/markets/:slug", async (c) => {
    const market = await deps.markets.getBySlug(c.req.param("slug"));
    return c.json({ market });
  });

  // Admin writes — gated by wallet whitelist (ADMIN_PUBKEYS env).
  route.post(
    "/v1/markets",
    deps.adminAuth,
    zValidator("json", createMarketInput),
    async (c) => {
      const market = await deps.markets.createDraft(c.req.valid("json"));
      return c.json({ market }, 201);
    },
  );

  route.post(
    "/v1/markets/:id/status",
    deps.adminAuth,
    zValidator("json", z.object({ status: marketStatusSchema })),
    async (c) => {
      const market = await deps.markets.setStatus(
        c.req.param("id"),
        c.req.valid("json").status,
      );
      return c.json({ market });
    },
  );

  // Called by deploy-demo-market.mjs after a successful on-chain create_market.
  // The script signs a tx with the admin keypair to talk to the chain; we now
  // require the same admin to be authenticated server-side too.
  route.post(
    "/v1/markets/:slug/on-chain-pubkey",
    deps.adminAuth,
    zValidator("json", setOnChainPubkeyInput),
    async (c) => {
      const market = await deps.markets.setOnChainPubkey(
        c.req.param("slug"),
        c.req.valid("json").onChainPubkey,
      );
      return c.json({ market });
    },
  );

  return route;
}
