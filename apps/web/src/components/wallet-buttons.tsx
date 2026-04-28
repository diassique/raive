"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  useWallet,
  type Wallet as AdapterWallet,
} from "@solana/wallet-adapter-react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

type Status =
  | { kind: "idle" }
  | { kind: "selecting"; walletName: string }
  | { kind: "connecting"; walletName: string }
  | { kind: "signing"; walletName: string }
  | { kind: "error"; walletName: string; message: string };

const PRIORITY = ["Phantom", "Solflare", "Backpack"] as const;

interface WalletButtonsProps {
  onSuccess?: () => void;
}

export function WalletButtons({ onSuccess }: WalletButtonsProps) {
  const { wallets, select, wallet, connect, connected, connecting } = useWallet();
  const auth = useAuth();
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  // Avoid SSR/CSR mismatch: wallet detection only happens in the browser, so
  // the server pass sees zero wallets and would render the "no wallet" fallback,
  // which then mismatches once the browser hydrates with extensions detected.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const ordered = useMemo(() => {
    const installed = wallets.filter((w) => w.readyState === "Installed");
    const others = wallets.filter((w) => w.readyState !== "Installed");
    const sortByPriority = (a: AdapterWallet, b: AdapterWallet) => {
      const ai = PRIORITY.findIndex((n) => n === a.adapter.name);
      const bi = PRIORITY.findIndex((n) => n === b.adapter.name);
      const aRank = ai === -1 ? 999 : ai;
      const bRank = bi === -1 ? 999 : bi;
      return aRank - bRank;
    };
    return [...installed.sort(sortByPriority), ...others.sort(sortByPriority)];
  }, [wallets]);

  // The whole connect→sign chain must run exactly once per click. The deps that
  // would naturally trigger an effect rerun (auth context value, status) change
  // mid-flight, so we gate the chain with a ref.
  const inFlightRef = useRef(false);

  const runFlow = (walletName: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    void (async () => {
      try {
        if (!connected) {
          setStatus({ kind: "connecting", walletName });
          await connect();
        }
        setStatus({ kind: "signing", walletName });
        await auth.signInWithWallet();
        onSuccess?.();
      } catch (err) {
        setStatus({
          kind: "error",
          walletName,
          message: err instanceof Error ? err.message : "Sign-in failed",
        });
      } finally {
        inFlightRef.current = false;
      }
    })();
  };

  // Stage 1 — user clicks. Either run the flow immediately (already selected)
  // or set "selecting" and let the bridge effect fire it once `wallet` updates.
  const handleClick = (w: AdapterWallet) => {
    if (inFlightRef.current) return;
    if (wallet?.adapter.name === w.adapter.name) {
      runFlow(w.adapter.name);
      return;
    }
    setStatus({ kind: "selecting", walletName: w.adapter.name });
    select(w.adapter.name);
  };

  // Stage 2 — bridge: when `select()` finishes propagating, fire the flow.
  // Guarded by `status.kind === "selecting"` so it can't refire after the flow
  // moves status to "connecting"/"signing"/"error".
  useEffect(() => {
    if (status.kind !== "selecting") return;
    if (!wallet || wallet.adapter.name !== status.walletName) return;
    runFlow(status.walletName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet, status]);

  if (!mounted) {
    return (
      <div className="flex flex-col gap-2.5" aria-hidden="true">
        <WalletSkeleton />
        <WalletSkeleton />
        <WalletSkeleton />
      </div>
    );
  }

  if (ordered.length === 0) {
    return (
      <div className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-5 text-center text-[12px] text-[var(--color-muted)]">
        No Solana wallet detected. Install{" "}
        <a
          href="https://phantom.com"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] hover:decoration-[var(--color-signal)]"
        >
          Phantom
        </a>
        ,{" "}
        <a
          href="https://solflare.com"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] hover:decoration-[var(--color-signal)]"
        >
          Solflare
        </a>
        , or{" "}
        <a
          href="https://backpack.app"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] hover:decoration-[var(--color-signal)]"
        >
          Backpack
        </a>
        , then refresh.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {ordered.map((w) => {
        const isPending =
          status.kind !== "idle" &&
          status.kind !== "error" &&
          status.walletName === w.adapter.name;
        const isError =
          status.kind === "error" && status.walletName === w.adapter.name;
        const installed = w.readyState === "Installed";

        let subtitle: string;
        if (isError) subtitle = truncate(status.message, 56);
        else if (isPending && status.kind === "selecting") subtitle = "Selecting wallet";
        else if (isPending && status.kind === "connecting") subtitle = "Approve in wallet";
        else if (isPending && status.kind === "signing") subtitle = "Awaiting signature";
        else subtitle = installed ? "Installed" : "Not detected";

        return (
          <button
            key={w.adapter.name}
            type="button"
            disabled={isPending || !installed}
            onClick={() => handleClick(w)}
            className="group relative flex items-center gap-3.5 rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-left transition hover:border-[var(--color-muted)] hover:bg-[var(--color-elevated)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-md bg-[var(--color-elevated)]"
              dangerouslySetInnerHTML={
                w.adapter.icon
                  ? { __html: `<img src="${w.adapter.icon}" alt="" class="h-5 w-5" />` }
                  : undefined
              }
            />
            <span className="flex flex-1 flex-col">
              <span className="text-[14px] font-medium text-[var(--color-accent)]">
                {w.adapter.name}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
                {subtitle}
              </span>
            </span>
            <span className="flex items-center gap-2 text-[11px] text-[var(--color-muted)]">
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <span className="opacity-0 transition group-hover:opacity-100">
                  Connect →
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

function WalletSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <span className="h-9 w-9 rounded-md bg-[var(--color-elevated)]" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3 w-24 rounded bg-[var(--color-elevated)]" />
        <span className="h-2 w-16 rounded bg-[var(--color-elevated)]/60" />
      </span>
    </div>
  );
}
