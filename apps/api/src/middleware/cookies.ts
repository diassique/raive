import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

export const SESSION_COOKIE = "raive.session";
export const CSRF_COOKIE = "raive.csrf";

interface CookieOpts {
  /** Time-to-live in seconds. */
  maxAgeSec: number;
  isProduction: boolean;
}

// HttpOnly: invisible to JS. Secure: HTTPS-only in prod. SameSite=Strict:
// never rides a cross-origin request. The opaque token never touches JS.
export function setSessionCookie(c: Context, token: string, opts: CookieOpts) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: opts.isProduction,
    sameSite: "Strict",
    path: "/",
    maxAge: opts.maxAgeSec,
  });
}

// CSRF double-submit token. Readable by JS so the SPA can echo it as
// X-CSRF-Token on writes; same-origin policy blocks cross-origin reads.
export function setCsrfCookie(c: Context, token: string, opts: CookieOpts) {
  setCookie(c, CSRF_COOKIE, token, {
    httpOnly: false,
    secure: opts.isProduction,
    sameSite: "Strict",
    path: "/",
    maxAge: opts.maxAgeSec,
  });
}

export function clearSessionCookies(c: Context, opts: { isProduction: boolean }) {
  deleteCookie(c, SESSION_COOKIE, {
    path: "/",
    secure: opts.isProduction,
    sameSite: "Strict",
  });
  deleteCookie(c, CSRF_COOKIE, {
    path: "/",
    secure: opts.isProduction,
    sameSite: "Strict",
  });
}

export function readSessionCookie(c: Context): string | null {
  return getCookie(c, SESSION_COOKIE) ?? null;
}

export function readCsrfCookie(c: Context): string | null {
  return getCookie(c, CSRF_COOKIE) ?? null;
}
