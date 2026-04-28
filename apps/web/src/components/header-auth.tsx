"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronDown, LogOut, LayoutGrid, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const HOVER_CLOSE_DELAY = 220;

export function HeaderAuthControls() {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Independent hover state for trigger and menu — ensures we only close
  // when BOTH have lost hover, regardless of mouseenter/mouseleave ordering.
  const hover = useRef({ trigger: false, menu: false });
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [coords, setCoords] = useState<{ top: number; right: number } | null>(
    null,
  );

  // ── Position computation ──────────────────────────────────────────
  useLayoutEffect(() => {
    if (!open) return;

    const update = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    };

    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  // ── Outside click + Escape handling ───────────────────────────────
  // Uses document-level listeners instead of a fullscreen overlay, so the
  // overlay doesn't shadow the trigger and break hover semantics.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      hover.current = { trigger: false, menu: false };
      setOpen(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hover.current = { trigger: false, menu: false };
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Cleanup any pending timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const maybeScheduleClose = useCallback(() => {
    if (hover.current.trigger || hover.current.menu) return;
    if (closeTimer.current) return;
    closeTimer.current = setTimeout(() => {
      // Re-check at fire time — the user may have re-entered.
      if (hover.current.trigger || hover.current.menu) {
        closeTimer.current = null;
        return;
      }
      setOpen(false);
      closeTimer.current = null;
    }, HOVER_CLOSE_DELAY);
  }, []);

  const handleTriggerEnter = useCallback(() => {
    hover.current.trigger = true;
    cancelClose();
    setOpen(true);
  }, [cancelClose]);

  const handleTriggerLeave = useCallback(() => {
    hover.current.trigger = false;
    maybeScheduleClose();
  }, [maybeScheduleClose]);

  const handleMenuEnter = useCallback(() => {
    hover.current.menu = true;
    cancelClose();
  }, [cancelClose]);

  const handleMenuLeave = useCallback(() => {
    hover.current.menu = false;
    maybeScheduleClose();
  }, [maybeScheduleClose]);

  // ── Render ────────────────────────────────────────────────────────

  // Skeleton during initial /v1/session resolution — avoids the flash.
  if (auth.status === "idle" || auth.status === "authenticating") {
    return (
      <div
        className="h-8 w-32 rounded-md bg-[var(--color-surface-2)] animate-pulse-soft"
        aria-hidden="true"
      />
    );
  }

  if (!auth.isAuthenticated || !auth.subject) {
    return (
      <>
        <Link
          href="/signin"
          className="text-[14px] text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
        >
          Sign in
        </Link>
        <Link
          href="#access"
          className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-4 py-2 text-[13px] font-medium text-[var(--color-ink)] transition hover:opacity-90"
        >
          Request access
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          // Click toggles regardless of hover state. Necessary for touch
          // devices, which never fire hover.
          cancelClose();
          if (open) {
            hover.current = { trigger: false, menu: false };
            setOpen(false);
          } else {
            hover.current.trigger = true;
            setOpen(true);
          }
        }}
        onMouseEnter={handleTriggerEnter}
        onMouseLeave={handleTriggerLeave}
        onFocus={handleTriggerEnter}
        onBlur={handleTriggerLeave}
        className="inline-flex items-center gap-2.5 rounded-md border border-[var(--color-border-2)] bg-[var(--color-surface-2)] px-3 py-2 transition hover:border-[var(--color-border-3)]"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="flex h-2 w-2 rounded-full bg-[var(--color-signal)] glow-signal" />
        <span className="font-mono text-[12px] tabular-nums text-[var(--color-text-primary)]">
          {formatSubject(auth.subject)}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--color-text-muted)] transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && coords && typeof document !== "undefined"
        ? createPortal(
            <DropdownMenu
              ref={menuRef}
              top={coords.top}
              right={coords.right}
              subject={auth.subject}
              onMouseEnter={handleMenuEnter}
              onMouseLeave={handleMenuLeave}
              onItemClick={() => {
                hover.current = { trigger: false, menu: false };
                cancelClose();
                setOpen(false);
              }}
              onSignOut={async () => {
                hover.current = { trigger: false, menu: false };
                cancelClose();
                setOpen(false);
                await auth.signOut();
              }}
            />,
            document.body,
          )
        : null}
    </>
  );
}

const DropdownMenu = ({
  ref,
  top,
  right,
  subject,
  onMouseEnter,
  onMouseLeave,
  onItemClick,
  onSignOut,
}: {
  ref: React.Ref<HTMLDivElement>;
  top: number;
  right: number;
  subject: { kind: "wallet" | "email"; value: string };
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onItemClick: () => void;
  onSignOut: () => Promise<void> | void;
}) => {
  return (
    <div
      ref={ref}
      role="menu"
      // Wrapper sits flush against the trigger's bottom edge (top - 8) and
      // uses pt-2 invisible padding as a hover bridge to the visible panel.
      // Mouse can traverse from trigger to panel without dropping hover.
      style={{ top: top - 8, right }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="fixed z-[70] w-72 origin-top-right pt-2 animate-fade-up-fast"
    >
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0e13] shadow-[0_20px_60px_-12px_rgba(0,0,0,0.7),0_8px_24px_-8px_rgba(0,0,0,0.5)] ring-1 ring-black/40">
        {/* Identity strip */}
        <div className="border-b border-white/[0.06] px-4 py-3.5">
          <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            <span className="flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)] glow-signal" />
            Signed in · {subject.kind}
          </div>
          <div className="mt-1.5 truncate font-mono text-[12.5px] text-[var(--color-text-primary)]">
            {subject.value}
          </div>
        </div>

        {/* Nav items */}
        <div className="py-1">
          <MenuLink
            href="/portfolio"
            icon={<Wallet className="h-3.5 w-3.5" />}
            label="Portfolio"
            onClick={onItemClick}
          />
          <MenuLink
            href="/markets"
            icon={<LayoutGrid className="h-3.5 w-3.5" />}
            label="Markets"
            onClick={onItemClick}
          />
        </div>

        {/* Sign out */}
        <button
          type="button"
          role="menuitem"
          onClick={onSignOut}
          className="flex w-full items-center gap-2.5 border-t border-white/[0.06] px-4 py-3 text-left text-[13.5px] text-[var(--color-text-secondary)] transition hover:bg-white/[0.03] hover:text-[var(--color-text-primary)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );
};

function MenuLink({
  href,
  icon,
  label,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] text-[var(--color-text-primary)] transition hover:bg-white/[0.03]"
    >
      <span className="text-[var(--color-text-muted)]">{icon}</span>
      {label}
    </Link>
  );
}

function formatSubject(subject: { kind: "wallet" | "email"; value: string }): string {
  if (subject.kind === "wallet") {
    const v = subject.value;
    return `${v.slice(0, 4)}…${v.slice(-4)}`;
  }
  return subject.value.length > 20
    ? `${subject.value.slice(0, 17)}…`
    : subject.value;
}
