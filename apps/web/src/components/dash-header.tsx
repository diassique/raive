"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { HeaderAuthControls } from "@/components/header-auth";

const NAV = [
  { href: "/portfolio", label: "Portfolio" },
  { href: "/markets", label: "Markets" },
] as const;

export function DashHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border-1)] bg-[var(--color-ink)]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-10">
          <Link href="/portfolio" className="shrink-0">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-[14px] md:flex">
            {NAV.map((item) => {
              const active =
                pathname === item.href || pathname?.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    active
                      ? "font-medium text-[var(--color-text-primary)]"
                      : "text-[var(--color-text-secondary)] transition hover:text-[var(--color-text-primary)]"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <HeaderAuthControls />
        </div>
      </div>
    </header>
  );
}
