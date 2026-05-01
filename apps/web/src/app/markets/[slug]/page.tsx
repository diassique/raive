"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import * as anchor from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  ArrowLeft,
  Check,
  CircleDot,
  Clock,
  ExternalLink,
  Lock,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { DashHeader } from "@/components/dash-header";
import { DashFooter } from "@/components/dash-footer";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type Market } from "@/lib/api";
import {
  betPda,
  marketPda,
  questionHash,
  useRaiveProgram,
  vaultAuthorityPda,
} from "@/lib/raive-program";

const a = (anchor as unknown as { default?: typeof anchor }).default ?? anchor;
const { BN } = a;

type OnChainState =
  | { kind: "checking" }
  | { kind: "missing"; reason: string }
  | { kind: "live"; account: OnChainMarket; vault: PublicKey }
  | { kind: "error"; message: string };

interface OnChainMarket {
  authority: PublicKey;
  usdcMint: PublicKey;
  vault: PublicKey;
  yesPool: bigint;
  noPool: bigint;
  betCount: bigint;
  status: { live?: object; resolving?: object; settled?: object; voided?: object };
  outcome: { pending?: object; yes?: object; no?: object };
  resolutionTime: bigint;
}

export default function MarketDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(params?.slug ?? "");

  const auth = useAuth();
  const router = useRouter();
  const { connection } = useConnection();
  const wallet = useWallet();
  const program = useRaiveProgram();

  const [market, setMarket] = useState<Market | null>(null);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [onChain, setOnChain] = useState<OnChainState>({ kind: "checking" });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (auth.status === "ready" && !auth.isAuthenticated) {
      router.replace("/signin");
    }
  }, [auth.status, auth.isAuthenticated, router]);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setMarketError(null);
    api
      .getMarket(slug)
      .then((res) => !cancelled && setMarket(res.market))
      .catch((err) => {
        if (cancelled) return;
        setMarketError(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to load market",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const [marketPubkey, qHash] = useMemo(() => {
    if (!market) return [null, null] as const;
    const h = questionHash(market.question);
    const [pda] = marketPda(h);
    return [pda, h] as const;
  }, [market?.question]);

  useEffect(() => {
    if (!marketPubkey || !program) return;
    let cancelled = false;
    setOnChain({ kind: "checking" });
    (
      (program.account as { market: { fetch(addr: PublicKey): Promise<unknown> } })
        .market.fetch(marketPubkey)
    )
      .then((acct) => {
        if (cancelled) return;
        const m = acct as OnChainMarket;
        setOnChain({ kind: "live", account: m, vault: m.vault });
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("Account does not exist")) {
          setOnChain({
            kind: "missing",
            reason: `No market deployed at ${marketPubkey.toBase58().slice(0, 8)}…`,
          });
        } else {
          setOnChain({ kind: "error", message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [marketPubkey?.toBase58(), program, refreshKey, market]);

  if (auth.status !== "ready" || !auth.isAuthenticated || !auth.subject) {
    return <BootSpinner />;
  }

  return (
    <main className="relative min-h-screen">
      <div className="absolute inset-0 grid-bg radial-fade -z-10 opacity-25" />
      <DashHeader />

      <div className="mx-auto max-w-6xl px-6 py-12">
        <Link
          href="/markets"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-text-muted)] transition hover:text-[var(--color-text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All markets
        </Link>

        {!market && !marketError && <DetailSkeleton />}
        {marketError && <ErrorBlock message={marketError} />}
        {market && (
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
            <MarketHeader market={market} onChain={onChain} />
            <BetPanel
              market={market}
              marketPubkey={marketPubkey}
              qHash={qHash}
              onChain={onChain}
              connection={connection}
              wallet={wallet}
              program={program}
              onSuccess={() => setRefreshKey((k) => k + 1)}
            />
          </div>
        )}
      </div>
      <DashFooter />
    </main>
  );
}

/* ───────────────────────────── header / market info ───────────────────────────── */

function MarketHeader({
  market,
  onChain,
}: {
  market: Market;
  onChain: OnChainState;
}) {
  const resolutionTime = new Date(market.resolutionTime);
  const ms = resolutionTime.getTime() - Date.now();
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);

  const statusInfo = onChainStatusInfo(onChain);

  return (
    <section className="animate-fade-up">
      {/* Status pill row */}
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill kind={statusInfo.tone}>
          {statusInfo.label}
        </StatusPill>
        <span className="text-[var(--color-text-faint)]">·</span>
        <span className="text-[13px] capitalize text-[var(--color-text-secondary)]">
          {market.category}
        </span>
        <span className="text-[var(--color-text-faint)]">·</span>
        <span className="text-[13px] uppercase tracking-wider text-[var(--color-text-muted)]">
          {market.oracleKind}
        </span>
      </div>

      {/* Question */}
      <h1 className="display-text mt-6 text-[40px] sm:text-[52px]">
        {market.question}
      </h1>

      {market.description && (
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
          {market.description}
        </p>
      )}

      {/* Stats grid */}
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Clock className="h-3.5 w-3.5" />}
          label="Resolves"
          value={
            ms <= 0
              ? "Due now"
              : days >= 1
                ? `${days}d ${hours}h`
                : `${hours}h`
          }
          sub={resolutionTime.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        />
        <StatCard
          icon={<CircleDot className="h-3.5 w-3.5" />}
          label="Status"
          value={
            onChain.kind === "live"
              ? statusLabel(onChain.account.status)
              : onChain.kind === "missing"
                ? "Not deployed"
                : onChain.kind === "checking"
                  ? "Checking…"
                  : "Error"
          }
          tone={onChain.kind === "live" ? "signal" : "muted"}
        />
        <StatCard
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Bets placed"
          value={
            onChain.kind === "live"
              ? String(BigInt(onChain.account.betCount.toString()))
              : "—"
          }
        />
      </div>

      <PoolBars onChain={onChain} />
      <ResolutionInfo market={market} />
    </section>
  );
}

function PoolBars({ onChain }: { onChain: OnChainState }) {
  if (onChain.kind !== "live") return null;
  const { yesPool, noPool } = onChain.account;
  const yes = BigInt(yesPool.toString());
  const no = BigInt(noPool.toString());
  const total = yes + no;
  const yesPct = total === 0n ? 50 : Number((yes * 1000n) / total) / 10;

  return (
    <div className="card-premium mt-10 p-7">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-[var(--color-signal)]" />
          <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Order pool
          </span>
        </div>
        <span className="tabular-nums text-[13px] font-medium text-[var(--color-text-secondary)]">
          ${(Number(total) / 1_000_000).toFixed(2)} total
        </span>
      </div>

      <div className="mt-6 flex h-2.5 overflow-hidden rounded-full bg-[var(--color-surface-3)]">
        <div
          className="h-full bg-gradient-to-r from-[var(--color-yes)] to-[var(--color-yes)]/80 transition-all duration-500"
          style={{ width: `${yesPct}%` }}
        />
        <div
          className="h-full bg-gradient-to-r from-[var(--color-no)]/80 to-[var(--color-no)] transition-all duration-500"
          style={{ width: `${100 - yesPct}%` }}
        />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--color-yes)]" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              YES
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-[22px] font-semibold tracking-tight text-[var(--color-yes)]">
              ${(Number(yes) / 1_000_000).toFixed(2)}
            </span>
            <span className="tabular-nums text-[12px] text-[var(--color-text-muted)]">
              {yesPct.toFixed(1)}%
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="flex items-center justify-end gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              NO
            </span>
            <span className="h-2 w-2 rounded-full bg-[var(--color-no)]" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-end gap-2">
            <span className="tabular-nums text-[12px] text-[var(--color-text-muted)]">
              {(100 - yesPct).toFixed(1)}%
            </span>
            <span className="tabular-nums text-[22px] font-semibold tracking-tight text-[var(--color-no)]">
              ${(Number(no) / 1_000_000).toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResolutionInfo({ market }: { market: Market }) {
  return (
    <div className="mt-8 rounded-2xl border border-[var(--color-border-1)] bg-[var(--color-surface-1)] p-6">
      <div className="flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-[var(--color-signal)]" />
        <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Resolution
        </span>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
        {market.oracleKind === "manual"
          ? "Resolved by an authorized signer after the resolution time. Authority publishes a YES/NO transaction; settlement is final and on-chain."
          : market.oracleKind === "pyth"
            ? "Resolved automatically using a Pyth price feed. The on-chain price at resolution time deterministically picks the outcome."
            : `Resolved via ${market.oracleKind} oracle.`}
      </p>
      {market.oracleFeed && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-md bg-[var(--color-surface-2)] px-2.5 py-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Feed
          </span>
          <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
            {market.oracleFeed.slice(0, 12)}…{market.oracleFeed.slice(-6)}
          </span>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────── bet panel ───────────────────────────── */

interface BetPanelProps {
  market: Market;
  marketPubkey: PublicKey | null;
  qHash: Uint8Array | null;
  onChain: OnChainState;
  connection: ReturnType<typeof useConnection>["connection"];
  wallet: ReturnType<typeof useWallet>;
  program: ReturnType<typeof useRaiveProgram>;
  onSuccess: () => void;
}

type BetStatus =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; signature: string }
  | { kind: "error"; message: string };

const QUICK_AMOUNTS = [10, 50, 100, 500];

type UserBetState =
  | { kind: "loading" }
  | { kind: "absent" }
  | {
      kind: "present";
      side: "YES" | "NO";
      amount: bigint;
      redeemed: boolean;
      betPda: PublicKey;
    };

function BetPanel(props: BetPanelProps) {
  const { onChain, marketPubkey, market, wallet, program } = props;
  const [side, setSide] = useState<"YES" | "NO">("YES");
  const [amount, setAmount] = useState<string>("10");
  const [status, setStatus] = useState<BetStatus>({ kind: "idle" });
  const [userBet, setUserBet] = useState<UserBetState>({ kind: "loading" });

  const usdcMint = onChain.kind === "live" ? onChain.account.usdcMint : null;

  // Fetch the authenticated user's Bet PDA for this market. Re-runs whenever
  // `onChain` updates (which itself re-runs on the parent's refreshKey), so a
  // freshly-placed bet shows up automatically without page reload.
  useEffect(() => {
    if (!program || !marketPubkey || !wallet.publicKey || !wallet.connected) {
      setUserBet({ kind: "absent" });
      return;
    }
    let cancelled = false;
    setUserBet({ kind: "loading" });

    const [betAddr] = betPda(marketPubkey, wallet.publicKey);
    (
      program.account as {
        bet: { fetch(addr: PublicKey): Promise<unknown> };
      }
    ).bet
      .fetch(betAddr)
      .then((raw) => {
        if (cancelled) return;
        const b = raw as {
          side: { yes?: object; no?: object };
          amount: { toString(): string };
          redeemed: boolean;
        };
        setUserBet({
          kind: "present",
          side: "yes" in b.side ? "YES" : "NO",
          amount: BigInt(b.amount.toString()),
          redeemed: b.redeemed,
          betPda: betAddr,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        // Anchor throws when the account does not exist — that just means
        // this user hasn't bet yet. Anything else is a real error and we
        // log it so we don't silently mask it.
        if (!message.includes("Account does not exist")) {
          // eslint-disable-next-line no-console
          console.warn("Failed to fetch user bet PDA:", err);
        }
        setUserBet({ kind: "absent" });
      });

    return () => {
      cancelled = true;
    };
  }, [program, marketPubkey, wallet.publicKey, wallet.connected, onChain]);

  // Mirror the on-chain payout formula from claim.rs:
  //   payout = stake * total_pool / winning_pool
  // Computed against the *post-bet* pool state (i.e. assuming no further
  // bets land between this one and resolution). u64 lamports → BigInt to
  // match the on-chain precision exactly.
  const projection = useMemo<
    | { kind: "ready"; payout: number; profit: number; multiplier: number; impliedProb: number }
    | { kind: "no-counter-party"; impliedProb: number }
    | null
  >(() => {
    if (onChain.kind !== "live") return null;
    const stake = parseFloat(amount);
    if (!Number.isFinite(stake) || stake <= 0) return null;

    const stakeLamports = BigInt(Math.round(stake * 1_000_000));
    if (stakeLamports === 0n) return null;

    const yesPool = BigInt(onChain.account.yesPool.toString());
    const noPool = BigInt(onChain.account.noPool.toString());

    // Implied probability of the SELECTED side at the *current* market state
    // (before this bet lands). Matches what the PoolBars are showing.
    const totalNow = yesPool + noPool;
    const myCurrentSide = side === "YES" ? yesPool : noPool;
    const impliedProb =
      totalNow === 0n ? 0.5 : Number(myCurrentSide) / Number(totalNow);

    // Post-bet pool state.
    const newYes = side === "YES" ? yesPool + stakeLamports : yesPool;
    const newNo = side === "NO" ? noPool + stakeLamports : noPool;
    const newTotal = newYes + newNo;
    const winningPool = side === "YES" ? newYes : newNo;
    const otherPool = side === "YES" ? newNo : newYes;

    // No one is on the opposite side yet — payout collapses to your own stake.
    if (otherPool === 0n) {
      return { kind: "no-counter-party", impliedProb };
    }

    const payoutLamports = (stakeLamports * newTotal) / winningPool;
    const payout = Number(payoutLamports) / 1_000_000;
    const profit = payout - stake;
    const multiplier = payout / stake;

    return { kind: "ready", payout, profit, multiplier, impliedProb };
  }, [onChain, side, amount]);

  const handleSubmit = useCallback(async () => {
    if (!program || !wallet.publicKey || !marketPubkey || !usdcMint) {
      setStatus({ kind: "error", message: "Wallet or market not ready" });
      return;
    }
    const lamports = parseLamports(amount);
    if (lamports === null) {
      setStatus({ kind: "error", message: "Enter a positive amount" });
      return;
    }

    setStatus({ kind: "submitting" });
    try {
      const [vaultAuth] = vaultAuthorityPda(marketPubkey);
      const vault = getAssociatedTokenAddressSync(usdcMint, vaultAuth, true);
      const bettorAta = getAssociatedTokenAddressSync(usdcMint, wallet.publicKey);
      const [betAddr] = betPda(marketPubkey, wallet.publicKey);

      const sideArg = side === "YES" ? { yes: {} } : { no: {} };
      const sig = await program.methods
        .placeBet(sideArg as never, new BN(lamports.toString()))
        .accounts({
          bettor: wallet.publicKey,
          market: marketPubkey,
          vault,
          bettorTokenAccount: bettorAta,
          bet: betAddr,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        } as never)
        .rpc();

      // Persist off-chain so /portfolio can display this bet without scanning
      // PDAs and so market_snapshots refresh. Best-effort: the on-chain bet
      // is real even if this fails; the next bet (or an indexer) will catch up.
      try {
        await api.recordBet(market.slug, {
          txSignature: sig,
          betPda: betAddr.toBase58(),
        });
      } catch (recordErr) {
        // eslint-disable-next-line no-console
        console.warn("Failed to record bet off-chain:", recordErr);
      }

      setStatus({ kind: "success", signature: sig });
      props.onSuccess();
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, [program, wallet.publicKey, marketPubkey, usdcMint, amount, side, props]);

  // Header label flips between "Place bet" and "Your position" depending on
  // whether the authenticated wallet already has a bet on this market — V1
  // enforces one bet per (market, bettor) via the on-chain PDA seed.
  const hasBet = userBet.kind === "present";

  return (
    <aside className="animate-fade-up lg:sticky lg:top-24 lg:self-start" style={{ animationDelay: "60ms" }}>
      <div className="card-premium p-6">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--color-signal)]" />
            <span className="text-[13px] font-medium text-[var(--color-text-primary)]">
              {hasBet ? "Your position" : "Place bet"}
            </span>
          </div>
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Phase 2
          </span>
        </div>

        {!wallet.connected && <WalletGate wallet={wallet} />}
        {onChain.kind === "missing" && <NotDeployedNote reason={onChain.reason} />}
        {onChain.kind === "error" && <ErrorInline message={onChain.message} />}

        {wallet.connected &&
          onChain.kind === "live" &&
          userBet.kind === "present" && (
            <UserPositionBlock
              userBet={userBet}
              marketAccount={onChain.account}
              successSig={
                status.kind === "success" ? status.signature : undefined
              }
            />
          )}

        {wallet.connected && onChain.kind === "live" && userBet.kind === "absent" && (
          <div className="flex flex-col gap-5">
            {/* Side toggle — premium look */}
            <div>
              <label className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
                Side
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["YES", "NO"] as const).map((s) => {
                  const selected = side === s;
                  const isYes = s === "YES";
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSide(s)}
                      disabled={status.kind === "submitting"}
                      className={
                        selected
                          ? isYes
                            ? "rounded-xl bg-[var(--color-yes)]/15 border border-[var(--color-yes)]/40 py-3.5 text-[14px] font-semibold text-[var(--color-yes)] shadow-[inset_0_0_0_1px_var(--color-yes)/0.1]"
                            : "rounded-xl bg-[var(--color-no)]/15 border border-[var(--color-no)]/40 py-3.5 text-[14px] font-semibold text-[var(--color-no)] shadow-[inset_0_0_0_1px_var(--color-no)/0.1]"
                          : "rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-2)] py-3.5 text-[14px] font-medium text-[var(--color-text-secondary)] transition hover:border-[var(--color-border-2)] hover:text-[var(--color-text-primary)]"
                      }
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Amount */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
                  Amount
                </label>
                <span className="text-[11px] text-[var(--color-text-faint)]">USDC</span>
              </div>
              <div className="mt-2 flex items-center rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-2)] focus-within:border-[var(--color-border-3)]">
                <span className="pl-4 text-[20px] font-medium text-[var(--color-text-muted)]">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  disabled={status.kind === "submitting"}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="flex-1 bg-transparent px-2 py-3.5 text-[20px] font-semibold tabular-nums tracking-tight text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-faint)]"
                  placeholder="0.00"
                />
              </div>
              <div className="mt-2 flex gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmount(String(amt))}
                    disabled={status.kind === "submitting"}
                    className="flex-1 rounded-md border border-[var(--color-border-1)] bg-[var(--color-surface-2)] py-1.5 text-[11px] font-medium tabular-nums text-[var(--color-text-secondary)] transition hover:border-[var(--color-border-2)] hover:text-[var(--color-text-primary)]"
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Payout projection */}
            {projection && (
              <Projection
                projection={projection}
                side={side}
                stake={parseFloat(amount) || 0}
              />
            )}

            {/* Submit */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={status.kind === "submitting"}
              className={
                status.kind === "submitting"
                  ? "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-surface-2)] px-4 py-3.5 text-[14px] font-semibold text-[var(--color-text-muted)]"
                  : side === "YES"
                    ? "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-yes)] px-4 py-3.5 text-[14px] font-semibold text-[var(--color-ink)] transition hover:opacity-90"
                    : "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-no)] px-4 py-3.5 text-[14px] font-semibold text-white transition hover:opacity-90"
              }
            >
              {status.kind === "submitting" ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Awaiting signature
                </>
              ) : (
                <>
                  Place {side} bet · ${amount || "0"}
                </>
              )}
            </button>

            {status.kind === "success" && <SuccessNote signature={status.signature} />}
            {status.kind === "error" && <ErrorInline message={status.message} />}

            <p className="border-t border-[var(--color-border-1)] pt-4 text-[11px] leading-relaxed text-[var(--color-text-faint)]">
              Signed by your wallet. Settled on Solana via the Anchor program.
              Encryption layer (Umbra/Arcium) ships in Phase 3.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

/* ───────────────────────────── helpers ───────────────────────────── */

function UserPositionBlock({
  userBet,
  marketAccount,
  successSig,
}: {
  userBet: { side: "YES" | "NO"; amount: bigint; redeemed: boolean };
  marketAccount: OnChainMarket;
  successSig?: string;
}) {
  const sideColor =
    userBet.side === "YES" ? "var(--color-yes)" : "var(--color-no)";
  const amountUsd = Number(userBet.amount) / 1_000_000;

  // Decode market resolution state to know whether the user has won/lost/etc.
  const settled = "settled" in marketAccount.status;
  const voided = "voided" in marketAccount.status;
  const outcomeYes = "yes" in marketAccount.outcome;
  const outcomeNo = "no" in marketAccount.outcome;
  const won =
    settled &&
    ((userBet.side === "YES" && outcomeYes) ||
      (userBet.side === "NO" && outcomeNo));
  const lost = settled && !won;

  let statusLabel: string;
  let statusClass: string;
  if (userBet.redeemed) {
    statusLabel = "Redeemed";
    statusClass = "text-[var(--color-text-secondary)]";
  } else if (voided) {
    statusLabel = "Voided — refund available";
    statusClass = "text-[var(--color-warning)]";
  } else if (won) {
    statusLabel = "Won — claim available";
    statusClass = "text-[var(--color-success)]";
  } else if (lost) {
    statusLabel = "Lost";
    statusClass = "text-[var(--color-danger)]";
  } else {
    statusLabel = "Open · awaiting resolution";
    statusClass = "text-[var(--color-text-secondary)]";
  }

  // Estimated payout if the user wins, computed from current pools (the same
  // formula on-chain `claim` will use, against post-bet pools).
  const yesPool = BigInt(marketAccount.yesPool.toString());
  const noPool = BigInt(marketAccount.noPool.toString());
  const totalPool = yesPool + noPool;
  const winningPool = userBet.side === "YES" ? yesPool : noPool;
  const projectedPayout =
    winningPool === 0n
      ? null
      : Number((userBet.amount * totalPool) / winningPool) / 1_000_000;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-2)] p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Side
          </span>
          <span
            className="text-[14px] font-bold uppercase"
            style={{ color: sideColor }}
          >
            {userBet.side}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Stake
          </span>
          <span className="tabular-nums text-[22px] font-semibold text-[var(--color-text-primary)]">
            ${amountUsd.toFixed(2)}
          </span>
        </div>
        {projectedPayout !== null && !settled && !voided && !userBet.redeemed && (
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Projected payout
            </span>
            <span className="tabular-nums text-[14px] font-medium text-[var(--color-text-secondary)]">
              ${projectedPayout.toFixed(2)}
              <span className="ml-1.5 text-[11px] text-[var(--color-text-faint)]">
                if {userBet.side} wins
              </span>
            </span>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border-1)] pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Status
          </span>
          <span className={`text-[12px] font-medium ${statusClass}`}>
            {statusLabel}
          </span>
        </div>
      </div>

      {successSig && <SuccessNote signature={successSig} />}

      <p className="border-t border-[var(--color-border-1)] pt-4 text-[11px] leading-relaxed text-[var(--color-text-faint)]">
        V1 enforces one bet per wallet per market — your position is locked in
        until the market resolves. Switch wallets in Phantom to take a counter
        position, or come back after settlement to claim.
      </p>
    </div>
  );
}

type ProjectionState =
  | { kind: "ready"; payout: number; profit: number; multiplier: number; impliedProb: number }
  | { kind: "no-counter-party"; impliedProb: number };

function Projection({
  projection,
  side,
  stake,
}: {
  projection: ProjectionState;
  side: "YES" | "NO";
  stake: number;
}) {
  const sideColor = side === "YES" ? "var(--color-yes)" : "var(--color-no)";

  if (projection.kind === "no-counter-party") {
    const counterSide = side === "YES" ? "NO" : "YES";
    return (
      <div className="rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-2)]/50 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            To win
          </span>
          <span className="tabular-nums text-[14px] font-medium text-[var(--color-text-muted)]">
            ${stake.toFixed(2)} (stake back)
          </span>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-text-faint)]">
          No {counterSide} bets yet — until someone takes the other side, your
          payout is just your stake. Once {counterSide} liquidity arrives, you
          earn their share of the pool.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-2)]/50 p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          To win
        </span>
        <span
          className="tabular-nums text-[20px] font-semibold"
          style={{ color: sideColor }}
        >
          ${projection.payout.toFixed(2)}
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Profit
        </span>
        <span className="tabular-nums text-[14px] font-medium text-[var(--color-text-primary)]">
          +${projection.profit.toFixed(2)}
          <span className="ml-2 text-[12px] text-[var(--color-text-faint)]">
            {projection.multiplier.toFixed(2)}x
          </span>
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between border-t border-[var(--color-border-1)] pt-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Implied {side}
        </span>
        <span className="tabular-nums text-[12px] text-[var(--color-text-secondary)]">
          {(projection.impliedProb * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

function StatusPill({
  kind,
  children,
}: {
  kind: "live" | "settled" | "voided" | "muted";
  children: React.ReactNode;
}) {
  const styles = {
    live: "bg-[var(--color-signal)]/12 text-[var(--color-signal)] border-[var(--color-signal)]/25",
    settled: "bg-[var(--color-text-secondary)]/10 text-[var(--color-text-secondary)] border-[var(--color-border-2)]",
    voided: "bg-[var(--color-no)]/12 text-[var(--color-no)] border-[var(--color-no)]/25",
    muted: "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border-1)]",
  }[kind];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${styles}`}
    >
      {kind === "live" && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-signal)] opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)]" />
        </span>
      )}
      {children}
    </span>
  );
}

function onChainStatusInfo(s: OnChainState): {
  tone: "live" | "settled" | "voided" | "muted";
  label: string;
} {
  if (s.kind !== "live") return { tone: "muted", label: "Off-chain only" };
  if ("settled" in s.account.status) return { tone: "settled", label: "Settled" };
  if ("voided" in s.account.status) return { tone: "voided", label: "Voided" };
  if ("resolving" in s.account.status) return { tone: "muted", label: "Resolving" };
  return { tone: "live", label: "Live" };
}

function statusLabel(s: OnChainMarket["status"]): string {
  if ("settled" in s) return "Settled";
  if ("resolving" in s) return "Resolving";
  if ("voided" in s) return "Voided";
  return "Live";
}

function parseLamports(value: string): bigint | null {
  const n = Number.parseFloat(value.trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return BigInt(Math.round(n * 1_000_000));
}

function StatCard({
  icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "signal" | "muted";
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-1)] p-4">
      <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
        {icon}
        <span className="text-[11px] font-medium uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div
        className={
          tone === "signal"
            ? "mt-2 text-[18px] font-semibold tracking-tight text-[var(--color-signal)]"
            : tone === "muted"
              ? "mt-2 text-[18px] font-medium text-[var(--color-text-muted)]"
              : "mt-2 text-[18px] font-semibold tracking-tight text-[var(--color-text-primary)]"
        }
      >
        {value}
      </div>
      {sub && (
        <div className="mt-1 text-[11px] text-[var(--color-text-muted)]">
          {sub}
        </div>
      )}
    </div>
  );
}

/**
 * Wallet adapter `connected` is a separate state machine from our server-side
 * session. SIWS at sign-in connects → signs → completes, but the adapter can
 * drift back to disconnected on navigation or page refresh. If the user has a
 * server session AND a previously-selected wallet, we just need a fresh
 * `connect()` — no full sign-in. Only redirect to /signin when there's no
 * server session at all.
 */
function WalletGate({
  wallet,
}: {
  wallet: ReturnType<typeof useWallet>;
}) {
  const auth = useAuth();
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setError(null);
    try {
      await wallet.connect();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connect failed");
    }
  }, [wallet]);

  // No server session — they really do need to sign in fresh.
  if (!auth.isAuthenticated) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--color-border-2)] bg-[var(--color-surface-1)] p-5 text-center">
        <p className="text-[13px] text-[var(--color-text-secondary)]">
          Sign in to place bets.
        </p>
        <Link
          href="/signin"
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-signal)] hover:underline"
        >
          Sign in →
        </Link>
      </div>
    );
  }

  // Authenticated but no wallet adapter selected — happens after magic-link
  // sign-in, or if the user's localStorage was cleared.
  if (!wallet.wallet) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--color-border-2)] bg-[var(--color-surface-1)] p-5 text-center">
        <p className="text-[13px] text-[var(--color-text-secondary)]">
          Connect a Solana wallet to place bets.
        </p>
        <Link
          href="/signin"
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--color-signal)] hover:underline"
        >
          Choose wallet →
        </Link>
      </div>
    );
  }

  // Authenticated + wallet was selected — just need a fresh adapter connect.
  const walletName = wallet.wallet.adapter.name;
  return (
    <div className="rounded-xl border border-dashed border-[var(--color-border-2)] bg-[var(--color-surface-1)] p-5 text-center">
      <p className="text-[13px] text-[var(--color-text-secondary)]">
        {walletName} disconnected. Reconnect to place bets.
      </p>
      <button
        type="button"
        disabled={wallet.connecting}
        onClick={connect}
        className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2 text-[13px] font-medium text-[var(--color-ink)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {wallet.connecting ? (
          <>
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[var(--color-ink)] border-t-transparent" />
            Connecting
          </>
        ) : (
          `Reconnect ${walletName}`
        )}
      </button>
      {error && (
        <p className="mt-2 text-[11px] text-[var(--color-danger)]">{error}</p>
      )}
    </div>
  );
}

function NotDeployedNote({ reason }: { reason: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--color-border-2)] bg-[var(--color-surface-1)] p-5">
      <div className="text-[13px] font-medium text-[var(--color-text-primary)]">
        Not yet deployed on-chain
      </div>
      <div className="mt-1 font-mono text-[11px] text-[var(--color-text-muted)]">
        {reason}
      </div>
      <div className="mt-3 text-[12px] leading-relaxed text-[var(--color-text-secondary)]">
        Cohort-1 markets are deployed by an admin script before they go live.
      </div>
    </div>
  );
}

function SuccessNote({ signature }: { signature: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/5 p-3.5">
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-success)]">
        <Check className="h-3.5 w-3.5 text-[var(--color-ink)]" strokeWidth={3} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-[var(--color-text-primary)]">
          Bet placed on-chain
        </div>
        <a
          href={`https://explorer.solana.com/tx/${signature}?cluster=custom&customUrl=http://localhost:8899`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1.5 truncate font-mono text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
        >
          {signature.slice(0, 8)}…{signature.slice(-8)}
          <ExternalLink className="h-3 w-3 flex-none" />
        </a>
      </div>
    </div>
  );
}

function ErrorInline({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--color-danger)]">
      {message.length > 200 ? message.slice(0, 200) + "…" : message}
    </div>
  );
}

function ErrorBlock({ message }: { message: string }) {
  return (
    <div className="mt-10 rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 p-8 text-center">
      <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
        Could not load market
      </p>
      <p className="mt-1.5 text-[13px] text-[var(--color-danger)]">{message}</p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        <div className="h-6 w-40 animate-pulse-soft rounded-full bg-[var(--color-surface-2)]" />
        <div className="h-14 w-3/4 animate-pulse-soft rounded-lg bg-[var(--color-surface-2)]" />
        <div className="h-4 w-full animate-pulse-soft rounded bg-[var(--color-surface-2)]/60" />
        <div className="h-4 w-2/3 animate-pulse-soft rounded bg-[var(--color-surface-2)]/60" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse-soft rounded-xl bg-[var(--color-surface-2)]" />
          ))}
        </div>
        <div className="h-40 animate-pulse-soft rounded-2xl bg-[var(--color-surface-2)]" />
      </div>
      <div className="h-[440px] animate-pulse-soft rounded-2xl bg-[var(--color-surface-2)]" />
    </div>
  );
}

function BootSpinner() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)] animate-pulse-soft">
        Verifying session
      </div>
    </main>
  );
}
