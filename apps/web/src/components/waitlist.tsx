"use client";

import { useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";

type Status = "idle" | "submitting" | "done" | "error";

export function Waitlist() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) {
      setErrorMsg("Enter a valid email.");
      setStatus("error");
      return;
    }
    setStatus("submitting");
    setErrorMsg(null);
    try {
      await api.joinWaitlist(email.trim(), "landing");
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Something went wrong. Try again.",
      );
    }
  }

  if (status === "done") {
    return (
      <div className="mx-auto flex max-w-md items-center justify-center gap-3 rounded-lg border border-[var(--color-signal)]/30 bg-[var(--color-signal)]/5 px-5 py-4">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-signal)]">
          <Check className="h-3.5 w-3.5 text-[var(--color-ink)]" strokeWidth={3} />
        </div>
        <div className="text-left">
          <div className="text-[14px] font-medium text-[var(--color-accent)]">
            You&apos;re on the list.
          </div>
          <div className="text-[12px] text-[var(--color-muted)]">
            A signed invitation lands in your inbox within 72 hours.
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-md">
      <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-1.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)] sm:flex-row">
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          disabled={status === "submitting"}
          placeholder="you@fund.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === "error") setStatus("idle");
          }}
          className="flex-1 bg-transparent px-4 py-3 text-[14px] text-[var(--color-accent)] placeholder-[var(--color-subtle)] outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--color-accent)] px-5 py-2.5 text-[13px] font-medium text-[var(--color-ink)] transition hover:bg-white disabled:cursor-not-allowed disabled:bg-[var(--color-elevated)] disabled:text-[var(--color-subtle)]"
        >
          {status === "submitting" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Submitting
            </>
          ) : (
            <>
              Request access
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
      {errorMsg && (
        <p className="mt-3 text-[12px] text-[var(--color-danger)]">{errorMsg}</p>
      )}
      <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
        Whitelisted onboarding · no public wallet registry
      </p>
    </form>
  );
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
