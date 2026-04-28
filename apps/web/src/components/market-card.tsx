import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Market } from "@/lib/api";

interface MarketCardProps {
  market: Market;
  /** Compact variant strips the description and uses smaller paddings. */
  compact?: boolean;
}

const CATEGORY_COLOR: Record<Market["category"], string> = {
  crypto: "text-[#f7b955]",
  macro: "text-[#7aa2f7]",
  sports: "text-[#ff8c5a]",
  politics: "text-[#f76e96]",
  culture: "text-[#c490ff]",
  onchain: "text-[var(--color-signal)]",
};

export function MarketCard({ market, compact = false }: MarketCardProps) {
  const resolutionTime = new Date(market.resolutionTime);
  const resolves = formatRelative(resolutionTime);
  const impliedYes = market.snapshot?.impliedYes ?? null;
  const liquidity = market.snapshot?.liquidityUsd ?? null;

  return (
    <Link
      href={`/markets/${market.slug}`}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--color-border-1)] bg-gradient-to-b from-[var(--color-surface-2)] to-[var(--color-surface-1)] transition duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-2)] hover:shadow-[0_8px_32px_-12px_rgba(0,0,0,0.6)] ${
        compact ? "p-5" : "p-6"
      }`}
    >
      {/* Header: category dot + oracle */}
      <div className="flex items-start justify-between gap-3">
        <CategoryTag category={market.category} oracle={market.oracleKind} />
        <ArrowUpRight className="h-4 w-4 text-[var(--color-text-faint)] opacity-0 transition group-hover:opacity-100 group-hover:text-[var(--color-text-secondary)]" />
      </div>

      {/* Question */}
      <h3
        className={`mt-5 leading-[1.3] tracking-[-0.012em] text-[var(--color-text-primary)] ${
          compact ? "text-[15px] font-medium" : "text-[16px] font-medium"
        }`}
      >
        {market.question}
      </h3>

      {/* Bottom stats row */}
      <div className="mt-auto pt-6">
        <div className="grid grid-cols-3 gap-3 border-t border-[var(--color-border-1)] pt-4">
          <Stat
            label="Implied YES"
            value={
              impliedYes !== null
                ? `${(impliedYes * 100).toFixed(0)}%`
                : "▓▓"
            }
            tone={impliedYes !== null ? "primary" : "faint"}
            ciphertext={impliedYes === null}
          />
          <Stat
            label="Liquidity"
            value={liquidity !== null ? formatUsdShort(liquidity) : "▓▓"}
            tone="secondary"
            ciphertext={liquidity === null}
          />
          <Stat
            label="Resolves"
            value={resolves}
            tone="secondary"
            align="end"
          />
        </div>
      </div>
    </Link>
  );
}

function CategoryTag({
  category,
  oracle,
}: {
  category: Market["category"];
  oracle: Market["oracleKind"];
}) {
  return (
    <div className="flex items-center gap-2">
      <span className={`flex items-center gap-1.5 ${CATEGORY_COLOR[category]}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        <span className="text-[11px] font-medium capitalize">{category}</span>
      </span>
      <span className="text-[var(--color-text-faint)]">·</span>
      <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-faint)]">
        {oracle}
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "primary",
  ciphertext = false,
  align = "start",
}: {
  label: string;
  value: string;
  tone?: "primary" | "secondary" | "faint";
  ciphertext?: boolean;
  align?: "start" | "end";
}) {
  const colorClass =
    tone === "primary"
      ? "text-[var(--color-text-primary)]"
      : tone === "secondary"
        ? "text-[var(--color-text-secondary)]"
        : "text-[var(--color-text-faint)]";

  return (
    <div
      className={`flex flex-col gap-1 ${align === "end" ? "items-end text-right" : "items-start"}`}
    >
      <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </span>
      <span
        className={`tabular-nums text-[14px] font-medium ${colorClass} ${ciphertext ? "ciphertext text-[12px]" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

/** "in 3d" / "in 2h" / "tomorrow" / "now" */
export function formatRelative(when: Date): string {
  const ms = when.getTime() - Date.now();
  if (ms <= 0) return "due";
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(ms / 86_400_000);
  if (days >= 2) return `${days}d`;
  if (days === 1) return "1d";
  if (hours >= 1) return `${hours}h`;
  return `${minutes}m`;
}

function formatUsdShort(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  return `$${amount.toFixed(0)}`;
}
