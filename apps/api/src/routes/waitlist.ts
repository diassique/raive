import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { joinWaitlistInput, type WaitlistService } from "@raive/core";

export function createWaitlistRoute(deps: { waitlist: WaitlistService }) {
  const route = new Hono();

  route.post(
    "/v1/waitlist",
    zValidator("json", joinWaitlistInput),
    async (c) => {
      const { entry, isNew } = await deps.waitlist.join(c.req.valid("json"));
      return c.json({ entry, isNew }, isNew ? 201 : 200);
    },
  );

  route.get("/v1/waitlist/count", async (c) => {
    const total = await deps.waitlist.totalSignups();
    return c.json({ total });
  });

  return route;
}
