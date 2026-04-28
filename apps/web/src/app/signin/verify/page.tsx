"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/logo";
import { useAuth } from "@/lib/auth-context";

type State =
  | { kind: "missing" }
  | { kind: "verifying" }
  | { kind: "success" }
  | { kind: "error"; message: string };

export default function MagicLinkVerifyPage() {
  return (
    <Suspense fallback={<Shell><Spinner /></Shell>}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const params = useSearchParams();
  const router = useRouter();
  const auth = useAuth();
  const [state, setState] = useState<State>({ kind: "verifying" });
  const ranRef = useRef(false);

  useEffect(() => {
    // Strict-mode + double-render guard. Token is single-use on the server,
    // so a second consume() would return 403 / "already used".
    if (ranRef.current) return;
    ranRef.current = true;

    const token = params.get("token");
    if (!token) {
      setState({ kind: "missing" });
      return;
    }

    auth
      .verifyMagicLink(token)
      .then(() => {
        setState({ kind: "success" });
        // Brief success flash, then redirect.
        setTimeout(() => router.replace("/portfolio"), 600);
      })
      .catch((err) => {
        setState({
          kind: "error",
          message:
            err instanceof Error
              ? err.message
              : "We couldn't verify that link.",
        });
      });
  }, [params, auth, router]);

  return (
    <Shell>
      {state.kind === "verifying" && <Spinner />}
      {state.kind === "success" && <SuccessCard />}
      {state.kind === "missing" && <MissingCard />}
      {state.kind === "error" && <ErrorCard message={state.message} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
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
        <div className="w-full max-w-[440px]">{children}</div>
      </div>
    </main>
  );
}

function Spinner() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface)]/80 p-10 backdrop-blur-xl">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--color-signal)]" />
      <div className="text-center">
        <div className="text-[14px] font-medium text-[var(--color-accent)]">
          Verifying your link
        </div>
        <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-subtle)]">
          One moment
        </div>
      </div>
    </div>
  );
}

function SuccessCard() {
  return (
    <div className="flex flex-col items-center gap-5 rounded-2xl border border-[var(--color-signal)]/30 bg-[var(--color-surface)]/80 p-10 backdrop-blur-xl">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-signal)]">
        <Check className="h-5 w-5 text-[var(--color-ink)]" strokeWidth={3} />
      </div>
      <div className="text-center">
        <div className="text-[15px] font-medium text-[var(--color-accent)]">
          You&apos;re signed in
        </div>
        <div className="mt-1 text-[12px] text-[var(--color-muted)]">
          Redirecting to your portfolio…
        </div>
      </div>
    </div>
  );
}

function MissingCard() {
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-surface)]/80 p-8 backdrop-blur-xl">
      <ShieldAlert className="h-5 w-5 text-[var(--color-muted)]" />
      <h1 className="text-xl font-semibold tracking-[-0.02em]">
        Missing token
      </h1>
      <p className="text-[13px] leading-relaxed text-[var(--color-muted)]">
        This URL doesn&apos;t carry a sign-in token. Open the link from the
        email we sent — or request a new one.
      </p>
      <Link
        href="/signin"
        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-ink)] transition hover:bg-white"
      >
        Back to sign in
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-surface)]/80 p-8 backdrop-blur-xl">
      <ShieldAlert className="h-5 w-5 text-[var(--color-danger)]" />
      <h1 className="text-xl font-semibold tracking-[-0.02em]">
        Link rejected
      </h1>
      <p className="text-[13px] leading-relaxed text-[var(--color-muted)]">
        {message}
      </p>
      <p className="text-[12px] leading-relaxed text-[var(--color-subtle)]">
        Magic links expire after 15 minutes and can only be used once. Request
        a fresh one to try again.
      </p>
      <Link
        href="/signin"
        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-ink)] transition hover:bg-white"
      >
        Request a new link
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
