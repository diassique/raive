import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import idl from "@/lib/raive-idl.json";

// Lucide dropped brand icons; inline the GitHub mark.
function GithubIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

const PROGRAM_ID = idl.address;
const GITHUB_URL = "https://github.com/diassique/raive";

// Resolve Solana cluster from the RPC URL the web client points at, so the
// footer never lies about which network the user is interacting with.
function detectCluster(): "mainnet-beta" | "devnet" | "testnet" | "localnet" | "custom" {
  const rpc = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "";
  if (rpc.includes("mainnet")) return "mainnet-beta";
  if (rpc.includes("devnet")) return "devnet";
  if (rpc.includes("testnet")) return "testnet";
  if (rpc.includes("localhost") || rpc.includes("127.0.0.1") || rpc === "") return "localnet";
  return "custom";
}

function explorerUrl(cluster: ReturnType<typeof detectCluster>): string {
  const base = `https://explorer.solana.com/address/${PROGRAM_ID}`;
  if (cluster === "mainnet-beta") return base;
  if (cluster === "localnet") {
    return `${base}?cluster=custom&customUrl=${encodeURIComponent("http://localhost:8899")}`;
  }
  return `${base}?cluster=${cluster}`;
}

export function DashFooter() {
  const cluster = detectCluster();
  const isProd = cluster === "mainnet-beta";
  const programShort = `${PROGRAM_ID.slice(0, 4)}…${PROGRAM_ID.slice(-4)}`;

  return (
    <footer className="mt-24 border-t border-[var(--color-border-1)]">
      <div className="mx-auto max-w-6xl px-6 py-10">
        {/* Brand + nav */}
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex max-w-md flex-col gap-3">
            <Logo />
            <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
              Dark-pool prediction markets on Solana. Open parimutuel today,
              encrypted commitments via Arcium MPC in progress.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[13px]">
            <Link
              href="/markets"
              className="text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
            >
              Markets
            </Link>
            <Link
              href="/portfolio"
              className="text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
            >
              Portfolio
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
            >
              <GithubIcon />
              GitHub
              <ExternalLink className="h-3 w-3 opacity-50" />
            </a>
            <a
              href={`${GITHUB_URL}/blob/main/SECURITY.md`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Security
            </a>
          </nav>
        </div>

        {/* Verifiability strip — the unique-to-crypto trust surface */}
        <div className="mt-8 flex flex-col gap-3 border-t border-[var(--color-border-1)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isProd
                    ? "bg-[var(--color-signal)]"
                    : "bg-[var(--color-warning)]"
                }`}
              />
              <span className="capitalize">{cluster}</span>
            </span>
            <span className="text-[var(--color-text-faint)]">·</span>
            <span>Program</span>
            <a
              href={explorerUrl(cluster)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono normal-case tracking-normal text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
            >
              {programShort}
              <ExternalLink className="h-3 w-3 opacity-50" />
            </a>
          </div>
          <div className="text-[11px] text-[var(--color-text-muted)]">
            © {new Date().getFullYear()} RAIVE · Apache 2.0
          </div>
        </div>

        {/* Risk disclaimer — auto-hides once mainnet ships */}
        {!isProd && (
          <p className="mt-5 rounded-md border border-[var(--color-warning)]/20 bg-[var(--color-warning)]/[0.04] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            <span className="font-medium text-[var(--color-warning)]">
              Test environment.
            </span>{" "}
            All transactions use {cluster} SOL and a non-canonical USDC mint.
            Nothing here is real value, financial advice, or a regulated
            offering.
          </p>
        )}
      </div>
    </footer>
  );
}
