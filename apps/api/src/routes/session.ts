import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import type { SessionService } from "@raive/core";
import { clearSessionCookies } from "../middleware/cookies";

export function createSessionRoute(deps: {
  sessionService: SessionService;
  sessionAuth: MiddlewareHandler;
  isProduction: boolean;
}) {
  const route = new Hono();

  route.get("/v1/session", deps.sessionAuth, (c) => {
    const auth = c.get("auth");
    return c.json({
      session: {
        id: auth.sessionId,
        subject: { kind: auth.subjectKind, value: auth.subjectValue },
      },
    });
  });

  route.post("/v1/session/revoke", deps.sessionAuth, async (c) => {
    const auth = c.get("auth");
    await deps.sessionService.revoke(auth.sessionId);
    clearSessionCookies(c, { isProduction: deps.isProduction });
    return c.json({ ok: true });
  });

  return route;
}
