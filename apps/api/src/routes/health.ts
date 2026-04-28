import { Hono } from "hono";

export const healthRoute = new Hono();

healthRoute.get("/health", (c) => {
  return c.json({
    status: "ok",
    service: "raive-api",
    timestamp: new Date().toISOString(),
  });
});
