export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// Dev defaults to a local validator (`solana-test-validator`). Override with
// NEXT_PUBLIC_SOLANA_RPC_URL to target devnet/mainnet/Helius.
export const SOLANA_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://api.devnet.solana.com"
    : "http://localhost:8899");

const CSRF_COOKIE = "raive.csrf";
const CSRF_HEADER = "X-CSRF-Token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

// `credentials: include` rides the HttpOnly session cookie. For state-changing
// methods we also echo the (non-HttpOnly) CSRF cookie back as a header to
// satisfy the server's double-submit check.
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };

  if (!SAFE_METHODS.has(method)) {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers[CSRF_HEADER] = csrf;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const message =
      isJson &&
      typeof body === "object" &&
      body &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error &&
      "message" in body.error &&
      typeof body.error.message === "string"
        ? body.error.message
        : res.statusText || "Request failed";
    throw new ApiError(res.status, body, message);
  }
  return body as T;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp("(?:^|;\\s*)" + escapeRegex(name) + "=([^;]*)"),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface SiwsChallenge {
  nonce: string;
  message: string;
  expiresAt: string;
}

/** Sign-in response. The session token is delivered ONLY via Set-Cookie. */
export interface SignInResult {
  expiresAt: string;
  subject: { kind: "wallet" | "email"; value: string };
}

export interface SessionInfo {
  session: {
    id: string;
    subject: { kind: "wallet" | "email"; value: string };
  };
}

export const api = {
  siwsChallenge: (walletAddress: string) =>
    request<SiwsChallenge>("/v1/auth/siws/challenge", {
      method: "POST",
      body: JSON.stringify({ walletAddress }),
    }),

  siwsVerify: (input: {
    walletAddress: string;
    message: string;
    signature: string;
  }) =>
    request<SignInResult>("/v1/auth/siws/verify", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  requestMagicLink: (email: string) =>
    request<{ status: string }>("/v1/auth/magic-link/request", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  verifyMagicLink: (token: string) =>
    request<SignInResult>("/v1/auth/magic-link/verify", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  session: () => request<SessionInfo>("/v1/session"),

  revokeSession: () =>
    request<{ ok: true }>("/v1/session/revoke", { method: "POST" }),

  listMarkets: () => request<{ markets: Market[] }>("/v1/markets"),

  getMarket: (slug: string) =>
    request<{ market: Market }>(`/v1/markets/${slug}`),

  joinWaitlist: (email: string, source = "landing") =>
    request<{ entry: unknown; isNew: boolean }>("/v1/waitlist", {
      method: "POST",
      body: JSON.stringify({ email, source }),
    }),

  recordBet: (slug: string, input: { txSignature: string; betPda: string }) =>
    request<{ bet: PlacedBetDTO }>(
      `/v1/markets/${encodeURIComponent(slug)}/bets`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  listMyBets: (opts: { limit?: number; offset?: number } = {}) => {
    const qs = new URLSearchParams();
    if (opts.limit !== undefined) qs.set("limit", String(opts.limit));
    if (opts.offset !== undefined) qs.set("offset", String(opts.offset));
    const query = qs.toString();
    return request<{ bets: PlacedBetWithMarketDTO[] }>(
      `/v1/me/bets${query ? "?" + query : ""}`,
    );
  },

  setMarketOnChainPubkey: (slug: string, onChainPubkey: string) =>
    request<{ market: Market }>(
      `/v1/markets/${encodeURIComponent(slug)}/on-chain-pubkey`,
      {
        method: "POST",
        body: JSON.stringify({ onChainPubkey }),
      },
    ),
};

export interface PlacedBetDTO {
  id: string;
  marketId: string;
  bettorAddress: string;
  side: "yes" | "no";
  amountLamports: string;
  amountUsd: number;
  txSignature: string;
  betPda: string;
  placedAt: string;
  redeemedAt: string | null;
  payoutLamports: string | null;
  payoutUsd: number | null;
  redemptionTxSignature: string | null;
}

export interface PlacedBetWithMarketDTO extends PlacedBetDTO {
  market: {
    slug: string;
    question: string;
    category: Market["category"];
    resolutionTime: string;
    status: Market["status"];
    onChainPubkey: string | null;
  };
}

export interface Market {
  id: string;
  slug: string;
  question: string;
  category:
    | "crypto"
    | "macro"
    | "sports"
    | "politics"
    | "culture"
    | "onchain";
  description: string | null;
  oracleKind: "pyth" | "switchboard" | "chainlink" | "manual";
  oracleFeed: string | null;
  resolutionTime: string;
  onChainPubkey: string | null;
  status: "draft" | "live" | "resolving" | "settled" | "voided";
  createdAt: string;
  updatedAt: string;
  snapshot: {
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    participantCount: number;
    impliedYes: number | null;
    updatedAt: string;
  } | null;
}
