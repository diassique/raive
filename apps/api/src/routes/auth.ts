import { randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  requestMagicLinkInput,
  siwsChallengeInput,
  siwsVerifyInput,
  verifyMagicLinkInput,
  type AuthService,
  type IssuedSession,
} from "@raive/core";
import {
  setCsrfCookie,
  setSessionCookie,
} from "../middleware/cookies";

export function createAuthRoute(deps: {
  auth: AuthService;
  isProduction: boolean;
}) {
  const route = new Hono();

  route.post(
    "/v1/auth/siws/challenge",
    zValidator("json", siwsChallengeInput),
    async (c) => {
      const { walletAddress } = c.req.valid("json");
      const challenge = await deps.auth.issueSiwsChallenge(walletAddress);
      return c.json({
        nonce: challenge.nonce,
        message: challenge.message,
        expiresAt: challenge.expiresAt.toISOString(),
      });
    },
  );

  route.post(
    "/v1/auth/siws/verify",
    zValidator("json", siwsVerifyInput),
    async (c) => {
      const body = c.req.valid("json");
      const issued = await deps.auth.verifySiwsAndIssueSession({
        walletAddress: body.walletAddress,
        message: body.message,
        signature: body.signature,
        meta: { userAgent: c.req.header("user-agent") ?? undefined },
      });
      return finishSignIn(c, issued, deps.isProduction);
    },
  );

  route.post(
    "/v1/auth/magic-link/request",
    zValidator("json", requestMagicLinkInput),
    async (c) => {
      await deps.auth.requestMagicLink(c.req.valid("json").email);
      // Always return 202 whether the email exists or not — no user enumeration.
      return c.json({ status: "queued" }, 202);
    },
  );

  route.post(
    "/v1/auth/magic-link/verify",
    zValidator("json", verifyMagicLinkInput),
    async (c) => {
      const { token } = c.req.valid("json");
      const issued = await deps.auth.verifyMagicLinkAndIssueSession(token, {
        userAgent: c.req.header("user-agent") ?? undefined,
      });
      return finishSignIn(c, issued, deps.isProduction);
    },
  );

  return route;
}

/**
 * Sign-in tail: session via HttpOnly Set-Cookie, CSRF via readable cookie,
 * non-sensitive subject metadata in the body. The plaintext session token
 * never enters JS scope — XSS cannot exfiltrate it.
 */
function finishSignIn(c: Context, issued: IssuedSession, isProduction: boolean) {
  const maxAgeSec = Math.max(
    1,
    Math.floor((issued.session.expiresAt.getTime() - Date.now()) / 1000),
  );
  const csrfToken = randomBytes(32).toString("base64url");

  setSessionCookie(c, issued.token, { maxAgeSec, isProduction });
  setCsrfCookie(c, csrfToken, { maxAgeSec, isProduction });

  return c.json(
    {
      expiresAt: issued.session.expiresAt.toISOString(),
      subject: {
        kind: issued.session.subjectKind,
        value: issued.session.subjectValue,
      },
    },
    201,
  );
}
