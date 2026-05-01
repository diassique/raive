import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  recordBetInput,
  UnauthorizedError,
  ValidationError,
  type BetService,
  type PlacedBet,
  type PlacedBetWithMarket,
} from "@raive/core";
import type { MiddlewareHandler } from "hono";

export function createBetsRoute(deps: {
  bets: BetService;
  sessionAuth: MiddlewareHandler;
}) {
  const route = new Hono();

  /**
   * Record a placed bet after the on-chain `place_bet` lands.
   * The wallet referenced in the on-chain Bet PDA must match the session
   * subject — otherwise it's not your bet to record.
   */
  route.post(
    "/v1/markets/:slug/bets",
    deps.sessionAuth,
    zValidator("json", recordBetInput),
    async (c) => {
      const auth = c.get("auth");
      if (auth.subjectKind !== "wallet") {
        throw new ValidationError(
          "Only wallet sessions can record bets — magic-link sessions need to connect a wallet first",
        );
      }
      const slug = c.req.param("slug");
      const body = c.req.valid("json");

      const bet = await deps.bets.record({
        slug,
        sessionWallet: auth.subjectValue,
        txSignature: body.txSignature,
        betPda: body.betPda,
      });
      return c.json({ bet: serializeBet(bet) }, 201);
    },
  );

  /** List the authenticated wallet's bets, newest first. */
  route.get("/v1/me/bets", deps.sessionAuth, async (c) => {
    const auth = c.get("auth");
    if (auth.subjectKind !== "wallet") {
      // Magic-link users haven't linked a wallet yet — nothing to show.
      return c.json({ bets: [] });
    }
    const limit = clampNumber(c.req.query("limit"), 1, 100, 50);
    const offset = clampNumber(c.req.query("offset"), 0, Number.MAX_SAFE_INTEGER, 0);

    const list = await deps.bets.listByBettor(auth.subjectValue, {
      limit,
      offset,
    });
    return c.json({ bets: list.map(serializeBetWithMarket) });
  });

  return route;
}

function serializeBet(bet: PlacedBet) {
  return {
    id: bet.id,
    marketId: bet.marketId,
    bettorAddress: bet.bettorAddress,
    side: bet.side,
    amountLamports: bet.amountLamports.toString(),
    amountUsd: Number(bet.amountLamports) / 1_000_000,
    txSignature: bet.txSignature,
    betPda: bet.betPda,
    placedAt: bet.placedAt.toISOString(),
    redeemedAt: bet.redeemedAt?.toISOString() ?? null,
    payoutLamports: bet.payoutLamports?.toString() ?? null,
    payoutUsd:
      bet.payoutLamports !== null
        ? Number(bet.payoutLamports) / 1_000_000
        : null,
    redemptionTxSignature: bet.redemptionTxSignature,
  };
}

function serializeBetWithMarket(bet: PlacedBetWithMarket) {
  return {
    ...serializeBet(bet),
    market: {
      slug: bet.market.slug,
      question: bet.market.question,
      category: bet.market.category,
      resolutionTime: bet.market.resolutionTime.toISOString(),
      status: bet.market.status,
      onChainPubkey: bet.market.onChainPubkey,
    },
  };
}

function clampNumber(
  raw: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Hush unused import warnings — these are imported for type narrowing.
void UnauthorizedError;
