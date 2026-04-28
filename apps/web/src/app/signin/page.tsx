"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, Mail } from "lucide-react";
import { Logo } from "@/components/logo";
import { WalletButtons } from "@/components/wallet-buttons";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";

type EmailState = "idle" | "submitting" | "sent" | "error";

export default function SignIn() {
  return (
    <main className="relative flex min-h-screen flex-col">
      <div className="absolute inset-0 grid-bg radial-fade -z-10 opacity-50" />
      <div className="absolute inset-0 spotlight -z-10" />

      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] text-[var(--color-muted)] transition hover:text-[var(--color-accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <Logo />
      </div>

      <div className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-[440px]">
          <SignInCard />
          <FootNote />
        </div>
      </div>
    </main>
  );
}

function SignInCard() {
  const auth = useAuth();
  const router = useRouter();

  // Already signed in? Skip the card.
  useEffect(() => {
    if (auth.isAuthenticated) router.replace("/portfolio");
  }, [auth.isAuthenticated, router]);

  return (
    <div className="flex flex-col gap-7 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface)]/80 p-8 backdrop-blur-xl shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
      <div className="flex flex-col gap-2 text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-signal)]">
          Sign in
        </p>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Enter the dark pool
        </h1>
        <p className="text-[13px] leading-relaxed text-[var(--color-muted)]">
          Connect a Solana wallet to sign a one-time message — no password, no
          custodial provider in between.
        </p>
      </div>

      <WalletButtons onSuccess={() => router.push("/portfolio")} />

      {auth.error && (
        <div className="rounded-md border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 px-3.5 py-2.5 text-[12px] text-[var(--color-danger)]">
          {auth.error}
        </div>
      )}

      <Divider>or email link</Divider>

      <EmailForm />

      <p className="text-center text-[12px] text-[var(--color-subtle)]">
        New to RAIVE?{" "}
        <Link
          href="/#access"
          className="text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 transition hover:decoration-[var(--color-signal)]"
        >
          Request an invite
        </Link>
      </p>
    </div>
  );
}

function EmailForm() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<EmailState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) {
      setError("Enter a valid email.");
      setState("error");
      return;
    }
    setState("submitting");
    setError(null);
    try {
      await auth.requestMagicLink(email.trim());
      setState("sent");
    } catch (err) {
      setState("error");
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not send link",
      );
    }
  }

  if (state === "sent") {
    return (
      <div className="flex items-center justify-center gap-3 rounded-md border border-[var(--color-signal)]/30 bg-[var(--color-signal)]/5 px-4 py-3.5">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-signal)]">
          <Check className="h-3.5 w-3.5 text-[var(--color-ink)]" strokeWidth={3} />
        </div>
        <div className="text-left">
          <div className="text-[13px] font-medium text-[var(--color-accent)]">
            Check your inbox
          </div>
          <div className="text-[11px] text-[var(--color-muted)]">
            A signed link will land within 60 seconds.
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
      <label className="relative">
        <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-subtle)]" />
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          disabled={state === "submitting"}
          placeholder="you@fund.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "error") setState("idle");
          }}
          className="w-full rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface)] py-3 pl-9 pr-3 text-[14px] text-[var(--color-accent)] placeholder-[var(--color-subtle)] outline-none transition focus:border-[var(--color-muted)] disabled:opacity-60"
        />
      </label>
      <button
        type="submit"
        disabled={state === "submitting"}
        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-ink)] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-[var(--color-elevated)] disabled:text-[var(--color-subtle)]"
      >
        {state === "submitting" ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Sending link
          </>
        ) : (
          <>
            Send sign-in link
            <ArrowRight className="h-3.5 w-3.5" />
          </>
        )}
      </button>
      {error && <p className="text-[11px] text-[var(--color-danger)]">{error}</p>}
    </form>
  );
}

function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-subtle)]">
      <div className="h-px flex-1 bg-[var(--color-border)]" />
      {children}
      <div className="h-px flex-1 bg-[var(--color-border)]" />
    </div>
  );
}

function FootNote() {
  return (
    <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-subtle)]">
      Wallet-first · ed25519 SIWS · no custodial provider in the signing path
    </p>
  );
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
