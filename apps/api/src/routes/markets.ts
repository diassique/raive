import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  createMarketInput,
  listMarketsQuery,
  marketStatusSchema,
  type MarketService,
} from "@raive/core";
import { z } from "zod";

export function createMarketsRoute(deps: { markets: MarketService }) {
  const route = new Hono();

  route.get("/v1/markets", zValidator("query", listMarketsQuery), async (c) => {
    const markets = await deps.markets.list(c.req.valid("query"));
    return c.json({ markets });
  });

  route.get("/v1/markets/:slug", async (c) => {
    const market = await deps.markets.getBySlug(c.req.param("slug"));
    return c.json({ market });
  });

  // TODO: gate writes behind admin middleware when the admin portal lands.
  route.post("/v1/markets", zValidator("json", createMarketInput), async (c) => {
    const market = await deps.markets.createDraft(c.req.valid("json"));
    return c.json({ market }, 201);
  });

  route.post(
    "/v1/markets/:id/status",
    zValidator("json", z.object({ status: marketStatusSchema })),
    async (c) => {
      const market = await deps.markets.setStatus(
        c.req.param("id"),
        c.req.valid("json").status,
      );
      return c.json({ market });
    },
  );

  return route;
}
