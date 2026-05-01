"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { DashHeader } from "@/components/dash-header";
import { DashFooter } from "@/components/dash-footer";
import { MarketCard } from "@/components/market-card";
import { useAuth } from "@/lib/auth-context";
import { api, ApiError, type Market, type PlacedBetWithMarketDTO } from "@/lib/api";

const FEATURED_LIMIT = 3;

export default function Portfolio() {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "ready" && !auth.isAuthenticated) {
      router.replace("/signin");
    }
  }, [auth.status, auth.isAuthenticated, router]);

  if (auth.status !== "ready" || !auth.isAuthenticated || !auth.subject) {
    return <BootSpinner />;
  }

  return (
    <main className="relative min-h-screen">
      <div className="absolute inset-0 grid-bg radial-fade -z-10 opacity-25" />
      <div className="absolute inset-0 spotlight -z-10 opacity-40" />
      <DashHeader />

      <div className="mx-auto max-w-6xl px-6 py-12">
        <WelcomeStrip subject={auth.subject} />
        <div className="mt-10 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <VaultPanel />
          <QuickStats />
        </div>
        <FeaturedMarkets />
        <ActivityPanel />
        <Nudges />
      </div>
      <DashFooter />
    </main>
  );
}

/* ─────────────── welcome strip ─────────────── */

function WelcomeStrip({
  subject,
}: {
  subject: { kind: "wallet" | "email"; value: string };
}) {
  const display =
    subject.kind === "wallet"
      ? `${subject.value.slice(0, 4)}…${subject.value.slice(-4)}`
      : subject.value;

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Welcome back
        </p>
        <h1 className="display-text mt-2 text-[44px] sm:text-[56px]">
          <span className="font-mono text-[var(--color-text-primary)]">
            {display}
          </span>
        </h1>
      </div>
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border-2)] bg-[var(--color-surface-2)] px-3.5 py-1.5">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-signal)] opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)]" />
        </span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-primary)]">
          Cohort 1
        </span>
        <span className="text-[var(--color-text-faint)]">·</span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)]">
          Devnet
        </span>
      </div>
    </div>
  );
}

/* ─────────────── vault ─────────────── */

function VaultPanel() {
  return (
    <section
      className="card-premium relative overflow-hidden p-7 animate-fade-up"
      style={{ animationDelay: "60ms" }}
    >
      <div className="pointer-events-none absolute -right-20 -top-16 h-64 w-64 rounded-full bg-[var(--color-signal)]/[0.04] blur-3xl" />
      <div className="relative flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--color-signal)]" />
            <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Shielded vault
            </span>
          </div>
          <PhaseBadge phase="Phase 3" />
        </div>

        <div>
          <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Available balance
          </p>
          <p className="mt-3 flex items-baseline gap-2.5">
            <span className="ciphertext text-[56px] font-light tracking-tight text-[var(--color-text-primary)]">
              ▓▓▓.▓▓
            </span>
            <span className="text-[14px] font-medium text-[var(--color-text-muted)]">
              USDC
            </span>
          </p>
          <p className="mt-3 text-[12px] leading-relaxed text-[var(--color-text-muted)]">
            Encrypted via Token-2022 Confidential · only you can decrypt
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-[var(--color-border-1)] bg-[var(--color-surface-2)] px-4 py-2 text-[13px] font-medium text-[var(--color-text-muted)]"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Deposit
          </button>
          <button
            type="button"
            disabled
            className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-[var(--color-border-1)] bg-[var(--color-surface-2)]/40 px-4 py-2 text-[13px] font-medium text-[var(--color-text-muted)]"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            Withdraw
          </button>
          <span className="ml-1 text-[11px] text-[var(--color-text-muted)]">
            Available with on-chain integration
          </span>
        </div>
      </div>
    </section>
  );
}

/* ─────────────── stats ─────────────── */

function QuickStats() {
  return (
    <section
      className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 animate-fade-up"
      style={{ animationDelay: "120ms" }}
    >
      <StatCard label="Active positions" value="0" hint="Open shielded bets" />
      <StatCard label="Lifetime volume" value="$0" hint="All-time" />
      <StatCard label="Resolved" value="0" hint="Markets you settled in" />
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border-1)] bg-[var(--color-surface-1)] p-5 transition hover:border-[var(--color-border-2)]">
      <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </span>
      <span className="mt-3 block text-[28px] font-semibold tabular-nums tracking-tight text-[var(--color-text-primary)]">
        {value}
      </span>
      <span className="mt-1 block text-[12px] text-[var(--color-text-muted)]">
        {hint}
      </span>
    </div>
  );
}

/* ─────────────── featured markets ─────────────── */

function FeaturedMarkets() {
  const [markets, setMarkets] = useState<Market[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listMarkets()
      .then((res) => {
        if (cancelled) return;
        const live = res.markets
          .filter((m) => m.status === "live")
          .sort(
            (a, b) =>
              new Date(a.resolutionTime).getTime() -
              new Date(b.resolutionTime).getTime(),
          )
          .slice(0, FEATURED_LIMIT);
        setMarkets(live);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load markets");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mt-14 animate-fade-up" style={{ animationDelay: "180ms" }}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Resolving soon
          </p>
          <h2 className="heading-text mt-1.5 text-[26px]">Featured markets</h2>
        </div>
        <Link
          href="/markets"
          className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
        >
          Browse all
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      {error ? (
        <ErrorBlock message={error} />
      ) : markets === null ? (
        <FeaturedSkeleton />
      ) : markets.length === 0 ? (
        <EmptyMarketsBlock />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {markets.map((m) => (
            <MarketCard key={m.id} market={m} compact />
          ))}
        </div>
      )}
    </section>
  );
}

function FeaturedSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-[200px] animate-pulse-soft rounded-2xl bg-[var(--color-surface-2)]"
        />
      ))}
    </div>
  );
}

function EmptyMarketsBlock() {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--color-border-2)] bg-[var(--color-surface-1)] p-12 text-center">
      <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
        No live markets right now
      </p>
      <p className="mt-2 text-[13px] text-[var(--color-text-muted)]">
        Cohort-1 markets land throughout the week. Check back soon.
      </p>
    </div>
  );
}

function ErrorBlock({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/5 p-6">
      <p className="text-[13px] text-[var(--color-danger)]">{message}</p>
      <p className="mt-1 text-[12px] text-[var(--color-text-muted)]">
        Markets are served by the API on :4000 — make sure it&apos;s running.
      </p>
    </div>
  );
}

/* ─────────────── activity ─────────────── */

function ActivityPanel() {
  const [bets, setBets] = useState<PlacedBetWithMarketDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listMyBets({ limit: 25 })
      .then((res) => {
        if (!cancelled) setBets(res.bets);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Could not load activity");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      className="mt-14 rounded-2xl border border-[var(--color-border-1)] bg-[var(--color-surface-1)] p-8 animate-fade-up"
      style={{ animationDelay: "240ms" }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <EyeOff className="h-4 w-4 text-[var(--color-signal)]" />
          <span className="text-[12px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Activity
          </span>
        </div>
        {bets !== null && (
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            {bets.length} {bets.length === 1 ? "bet" : "bets"}
          </span>
        )}
      </div>

      {error ? (
        <ActivityError message={error} />
      ) : bets === null ? (
        <ActivitySkeleton />
      ) : bets.length === 0 ? (
        <ActivityEmpty />
      ) : (
        <ActivityList bets={bets} />
      )}
    </section>
  );
}

function ActivitySkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-14 animate-pulse-soft rounded-lg bg-[var(--color-surface-2)]"
        />
      ))}
    </div>
  );
}

function ActivityEmpty() {
  return (
    <>
      <h3 className="heading-text mt-4 text-[22px]">No bets yet</h3>
      <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
        Your placed bets, settlements, and payouts will appear here. In Phase 3
        these become encrypted commitments visible only to you.
      </p>
    </>
  );
}

function ActivityError({ message }: { message: string }) {
  return (
    <p className="mt-4 text-[13px] text-[var(--color-danger)]">
      Could not load activity: {message}
    </p>
  );
}

function ActivityList({ bets }: { bets: PlacedBetWithMarketDTO[] }) {
  return (
    <div className="mt-5 flex flex-col divide-y divide-[var(--color-border-1)]">
      {bets.map((bet) => (
        <ActivityRow key={bet.id} bet={bet} />
      ))}
    </div>
  );
}

function ActivityRow({ bet }: { bet: PlacedBetWithMarketDTO }) {
  const placed = new Date(bet.placedAt);
  const sideColor =
    bet.side === "yes" ? "text-[var(--color-yes)]" : "text-[var(--color-no)]";

  // Status: redeemed (claimed/refunded) takes priority, else show market state.
  const status = bet.redeemedAt
    ? "Redeemed"
    : bet.market.status === "settled"
      ? "Settled — claim available"
      : bet.market.status === "voided"
        ? "Voided — refund available"
        : "Open";

  return (
    <Link
      href={`/markets/${bet.market.slug}`}
      className="group flex items-center justify-between gap-4 py-4 transition hover:bg-[var(--color-surface-2)]/40 -mx-3 px-3 rounded-lg"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-bold uppercase ${sideColor}`}>
            {bet.side}
          </span>
          <span className="text-[var(--color-text-faint)]">·</span>
          <span className="truncate text-[13px] font-medium text-[var(--color-text-primary)]">
            {bet.market.question}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
          <span>{formatRelative(placed)}</span>
          <span className="text-[var(--color-text-faint)]">·</span>
          <span className="font-mono normal-case">
            {bet.txSignature.slice(0, 8)}…{bet.txSignature.slice(-4)}
          </span>
          <span className="text-[var(--color-text-faint)]">·</span>
          <span>{status}</span>
        </div>
      </div>
      <div className="flex flex-col items-end gap-0.5">
        <span className="tabular-nums text-[14px] font-semibold text-[var(--color-text-primary)]">
          ${bet.amountUsd.toFixed(2)}
        </span>
        {bet.payoutUsd !== null && (
          <span className="tabular-nums text-[11px] text-[var(--color-success)]">
            +${bet.payoutUsd.toFixed(2)}
          </span>
        )}
      </div>
    </Link>
  );
}

function formatRelative(when: Date): string {
  const ms = Date.now() - when.getTime();
  if (ms < 0) return "just now";
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / 86_400_000);
  if (days >= 1) return `${days}d ago`;
  if (hours >= 1) return `${hours}h ago`;
  if (minutes >= 1) return `${minutes}m ago`;
  return "just now";
}

/* ─────────────── nudges ─────────────── */

function Nudges() {
  const items = [
    {
      icon: <Lock className="h-3.5 w-3.5" />,
      label: "Read the privacy thesis",
      href: "/#thesis",
    },
    {
      icon: <Sparkles className="h-3.5 w-3.5" />,
      label: "How a shielded bet works",
      href: "/#how",
    },
    {
      icon: <ArrowUpRight className="h-3.5 w-3.5" />,
      label: "Set up a Solana wallet",
      href: "https://docs.phantom.com/getting-started/installing-phantom",
      external: true,
    },
  ];

  return (
    <section
      className="mt-14 mb-16 grid gap-3 sm:grid-cols-3 animate-fade-up"
      style={{ animationDelay: "300ms" }}
    >
      {items.map((item) => {
        const className =
          "group flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border-1)] bg-[var(--color-surface-1)] p-4 transition hover:border-[var(--color-border-2)] hover:bg-[var(--color-surface-2)]";
        const inner = (
          <>
            <span className="flex items-center gap-2.5 text-[13px] font-medium text-[var(--color-text-primary)]">
              <span className="text-[var(--color-signal)]">{item.icon}</span>
              {item.label}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--color-text-faint)] transition group-hover:translate-x-0.5 group-hover:text-[var(--color-text-primary)]" />
          </>
        );
        return item.external ? (
          <a
            key={item.label}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className={className}
          >
            {inner}
          </a>
        ) : (
          <Link key={item.label} href={item.href} className={className}>
            {inner}
          </Link>
        );
      })}
    </section>
  );
}

/* ─────────────── helpers ─────────────── */

function PhaseBadge({ phase }: { phase: string }) {
  return (
    <span className="rounded-md border border-[var(--color-border-2)] bg-[var(--color-surface-2)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
      coming with {phase}
    </span>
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
