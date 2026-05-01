"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { DashHeader } from "@/components/dash-header";
import { DashFooter } from "@/components/dash-footer";
import { MarketCard } from "@/components/market-card";
import { api, ApiError, type Market } from "@/lib/api";

const CATEGORIES = [
  "all",
  "crypto",
  "macro",
  "sports",
  "politics",
  "culture",
  "onchain",
] as const;

type Category = (typeof CATEGORIES)[number];

export default function MarketsPage() {
  const [markets, setMarkets] = useState<Market[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<Category>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .listMarkets()
      .then((res) => {
        if (!cancelled) setMarkets(res.markets);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to load markets",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!markets) return null;
    const q = query.trim().toLowerCase();
    return markets.filter((m) => {
      if (category !== "all" && m.category !== category) return false;
      if (!q) return true;
      return (
        m.question.toLowerCase().includes(q) ||
        (m.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [markets, category, query]);

  const counts = useMemo(() => {
    if (!markets) return { live: 0, settled: 0, draft: 0 };
    return markets.reduce(
      (acc, m) => {
        if (m.status === "live") acc.live++;
        else if (m.status === "settled") acc.settled++;
        else if (m.status === "draft") acc.draft++;
        return acc;
      },
      { live: 0, settled: 0, draft: 0 },
    );
  }, [markets]);

  return (
    <main className="relative min-h-screen">
      <div className="absolute inset-0 grid-bg radial-fade -z-10 opacity-30" />
      <DashHeader />

      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow eyebrow-signal">Catalog</p>
            <h1 className="display-text mt-3 text-[44px] sm:text-[56px]">
              Markets
            </h1>
            <p className="mt-3 max-w-xl text-[14px] leading-[1.6] text-[var(--color-text-secondary)]">
              Trade dark-pool predictions on crypto, macro, politics, and onchain
              events. Positions are encrypted until resolution.
            </p>
          </div>
          <div className="flex items-center gap-5">
            <CountBadge label="Live" value={counts.live} tone="signal" />
            <CountBadge label="Settled" value={counts.settled} tone="muted" />
            <CountBadge label="Draft" value={counts.draft} tone="faint" />
          </div>
        </div>

        <div
          className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-up"
          style={{ animationDelay: "60ms" }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((c) => {
              const active = c === category;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={
                    active
                      ? "rounded-full border border-[var(--color-border-3)] bg-gradient-to-b from-[var(--color-surface-3)] to-[var(--color-surface-2)] px-4 py-1.5 text-[12px] font-medium capitalize text-[var(--color-text-primary)] shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]"
                      : "rounded-full border border-transparent px-4 py-1.5 text-[12px] font-medium capitalize text-[var(--color-text-muted)] transition hover:border-[var(--color-border-2)] hover:text-[var(--color-text-primary)]"
                  }
                >
                  {c}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
            <input
              type="search"
              placeholder="Search question…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border-1)] bg-[var(--color-surface-1)] py-2 pl-9 pr-3 text-[13px] text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] outline-none transition focus:border-[var(--color-border-3)] focus:bg-[var(--color-surface-2)] sm:w-72"
            />
          </div>
        </div>

        <section
          className="mt-10 animate-fade-up"
          style={{ animationDelay: "120ms" }}
        >
          {error ? (
            <ErrorState message={error} />
          ) : !filtered ? (
            <Loading />
          ) : filtered.length === 0 ? (
            <EmptyState query={query} category={category} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((m) => (
                <MarketCard key={m.id} market={m} />
              ))}
            </div>
          )}
        </section>
      </div>
      <DashFooter />
    </main>
  );
}

function CountBadge({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "signal" | "muted" | "faint";
}) {
  const dotClass =
    tone === "signal"
      ? "bg-[var(--color-signal)] glow-signal"
      : tone === "muted"
        ? "bg-[var(--color-border-3)]"
        : "bg-[var(--color-border-2)]";

  const labelClass =
    tone === "faint"
      ? "text-[var(--color-text-faint)]"
      : "text-[var(--color-text-muted)]";

  return (
    <div className="flex items-center gap-2">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      <span
        className={`text-[11px] font-medium uppercase tracking-wider ${labelClass}`}
      >
        {label}
      </span>
      <span className="tabular-nums text-[13px] font-medium text-[var(--color-text-primary)]">
        {value}
      </span>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-[var(--color-border-1)] bg-gradient-to-b from-[var(--color-surface-2)] to-[var(--color-surface-1)] py-24 text-[var(--color-text-muted)]">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span className="text-[12px] font-medium uppercase tracking-wider">
        Loading markets
      </span>
    </div>
  );
}

function EmptyState({ query, category }: { query: string; category: Category }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-1)] bg-gradient-to-b from-[var(--color-surface-2)] to-[var(--color-surface-1)] py-24 text-center">
      <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
        No markets match.
      </p>
      <p className="text-[13px] text-[var(--color-text-muted)]">
        {query
          ? `Nothing for "${query}" in ${category}.`
          : `Nothing live in ${category} yet.`}
      </p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 py-20 text-center">
      <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
        Could not reach the catalog
      </p>
      <p className="font-mono text-[12px] text-[var(--color-danger)]">{message}</p>
      <p className="text-[13px] text-[var(--color-text-muted)]">
        Refresh the page, or check that the API is running on :4000.
      </p>
    </div>
  );
}
