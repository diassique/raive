import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
} from "lucide-react";
import { HeaderAuthControls } from "@/components/header-auth";
import { Logo } from "@/components/logo";
import { Waitlist } from "@/components/waitlist";

export default function Landing() {
  return (
    <main className="relative min-h-screen">
      <Header />
      <Hero />
      <Marquee />
      <Problem />
      <HowItWorks />
      <BuiltFor />
      <Primitives />
      <Thesis />
      <Markets />
      <Closing />
      <Footer />
    </main>
  );
}

/* ─────────────────────────────────────────────────────────── HEADER */

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-ink)]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Logo />
        <nav className="hidden items-center gap-8 text-[13px] text-[var(--color-muted)] md:flex">
          <Link href="#problem" className="transition hover:text-[var(--color-accent)]">
            Problem
          </Link>
          <Link href="#how" className="transition hover:text-[var(--color-accent)]">
            How it works
          </Link>
          <Link href="#primitives" className="transition hover:text-[var(--color-accent)]">
            Primitives
          </Link>
          <Link href="#markets" className="transition hover:text-[var(--color-accent)]">
            Markets
          </Link>
          <Link href="#thesis" className="transition hover:text-[var(--color-accent)]">
            Thesis
          </Link>
        </nav>
        <div className="flex items-center gap-4">
          <HeaderAuthControls />
        </div>
      </div>
    </header>
  );
}

/* ─────────────────────────────────────────────────────────── HERO */

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-[var(--color-border)]">
      <div className="absolute inset-0 grid-bg radial-fade opacity-70" />
      <div className="absolute inset-0 spotlight" />
      <div className="noise" />

      <div className="relative mx-auto max-w-6xl px-6 pt-28 pb-24 lg:pt-36 lg:pb-32">
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <div className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-elevated)]/80 px-3.5 py-1.5 text-[11px] font-medium tracking-[0.12em] text-[var(--color-muted)] backdrop-blur">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-signal)] opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--color-signal)]" />
            </span>
            <span className="text-[var(--color-accent)]">BUILDING ON ARCIUM MAINNET ALPHA</span>
          </div>

          <h1 className="text-balance text-[56px] font-semibold leading-[0.98] tracking-[-0.03em] sm:text-[80px] lg:text-[96px]">
            Trade outcomes.
            <br />
            <span className="text-[var(--color-muted)]">Leave no trace.</span>
          </h1>

          <p className="mt-8 max-w-2xl text-balance text-[17px] leading-relaxed text-[var(--color-muted)]">
            The encrypted layer for prediction markets on Solana. Bet sizes, sides,
            and wallets stay shielded from open to settlement — so whales trade at
            size and agents protect alpha.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="#access"
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-5 py-3 text-sm font-medium text-[var(--color-ink)] transition hover:bg-white"
            >
              Request early access
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#how"
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border-strong)] bg-[var(--color-elevated)]/60 px-5 py-3 text-sm font-medium text-[var(--color-accent)] transition hover:border-[var(--color-muted)]"
            >
              How it works
              <ArrowDown className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[12px] text-[var(--color-subtle)]">
            <StackBadge label="Arcium" />
            <StackBadge label="Umbra" />
            <StackBadge label="Token-2022 Confidential" />
            <StackBadge label="Pyth" />
            <StackBadge label="Solana" />
          </div>
        </div>

        <HeroArtifact />
      </div>
    </section>
  );
}

function StackBadge({ label }: { label: string }) {
  return (
    <span className="font-mono uppercase tracking-[0.18em]">· {label}</span>
  );
}

function HeroArtifact() {
  return (
    <div className="relative mx-auto mt-20 max-w-3xl">
      <div className="pointer-events-none absolute -inset-x-20 -top-10 bottom-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_100%,rgba(182,248,75,0.08),transparent)]" />
      <div className="relative overflow-hidden rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)]/80 backdrop-blur">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--color-signal)]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-muted)]">
              Market · BTC closes &gt; $150k by May 10
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--color-subtle)]">
            resolves in 16d · Pyth feed
          </span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-[var(--color-border)]">
          <ArtifactSide
            icon={<EyeOff className="h-3.5 w-3.5" />}
            label="Shielded order flow"
            rows={[
              { addr: "enc://▓▓▓▓", side: "YES", amt: "$▓▓▓,▓▓▓", signal: true },
              { addr: "enc://▓▓▓▓", side: "NO", amt: "$▓▓▓,▓▓▓" },
              { addr: "enc://▓▓▓▓", side: "YES", amt: "$▓▓▓" },
              { addr: "enc://▓▓▓▓", side: "YES", amt: "$▓▓,▓▓▓" },
            ]}
            shielded
          />
          <ArtifactSide
            icon={<Eye className="h-3.5 w-3.5 text-[var(--color-danger)]" />}
            label="Public ledger (Polymarket)"
            rows={[
              { addr: "0x7f3a…2bc1", side: "YES", amt: "$52,000", signal: true },
              { addr: "0xfe41…a8d2", side: "NO", amt: "$18,500" },
              { addr: "0x2d50…b713", side: "YES", amt: "$4,200" },
              { addr: "0x9c2b…55f0", side: "YES", amt: "$91,400" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

type Row = { addr: string; side: string; amt: string; signal?: boolean };

function ArtifactSide({
  icon,
  label,
  rows,
  shielded,
}: {
  icon: React.ReactNode;
  label: string;
  rows: Row[];
  shielded?: boolean;
}) {
  return (
    <div className="p-5">
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-muted)]">
          {label}
        </span>
      </div>
      <div className="space-y-1.5 font-mono text-[12px]">
        {rows.map((r, i) => (
          <div
            key={i}
            className={`grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-sm px-1 py-1 ${
              r.signal && !shielded ? "bg-[var(--color-danger)]/10" : ""
            }`}
          >
            <span className={shielded ? "ciphertext" : "text-[var(--color-muted)]"}>
              {r.addr}
            </span>
            <span
              className={`text-[10px] tracking-wider ${
                shielded
                  ? "text-[var(--color-subtle)]"
                  : r.side === "YES"
                    ? "text-[var(--color-signal-dim)]"
                    : "text-[var(--color-danger)]"
              }`}
            >
              {r.side}
            </span>
            <span className={shielded ? "ciphertext" : "text-[var(--color-accent)]"}>
              {r.amt}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── MARQUEE */

function Marquee() {
  const items = [
    "$42B in prediction-market volume in 2025",
    "100% public",
    "Every whale tracked within seconds",
    "Every position front-run before settlement",
    "Every AI strategy leaked to copy-traders",
  ];
  const all = [...items, ...items];
  return (
    <section className="border-b border-[var(--color-border)] bg-[var(--color-ink)]">
      <div className="overflow-hidden py-4">
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--color-subtle)]">
          {all.map((item, i) => (
            <span key={i} className="flex items-center gap-10">
              <span>{item}</span>
              <span className="text-[var(--color-border-strong)]">◆</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── PROBLEM */

function Problem() {
  return (
    <section id="problem" className="relative border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>The problem</SectionEyebrow>
        <SectionHeading>
          Every public prediction market is
          <br />
          <span className="text-[var(--color-muted)]">a strategy leak.</span>
        </SectionHeading>
        <SectionLead>
          Polymarket and Kalshi together will clear $42 billion this year — on
          ledgers where every wallet, every size, and every side is visible in
          real time. Whales can&apos;t trade at institutional size without moving
          the book against themselves. AI agents can&apos;t run alpha without
          copy-traders fading them in the next block.
        </SectionLead>

        <div className="mt-16 grid gap-px overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-border)] md:grid-cols-2">
          <ProblemCard
            icon={<Eye className="h-4 w-4 text-[var(--color-danger)]" />}
            label="Today"
            title="Your position is public theatre."
            body="A $500K YES bet lands on-chain. Within 11 seconds, a whale-tracking bot retweets it. Counter-parties front-run. Copy-traders ride the wake. Your edge is gone before the market resolves."
            metric="11s"
            metricLabel="until your trade is everywhere"
            danger
          />
          <ProblemCard
            icon={<Lock className="h-4 w-4 text-[var(--color-signal)]" />}
            label="With RAIVE"
            title="Only the outcome is public."
            body="Your deposit is a confidential SPL balance. Your bet is an encrypted commitment settled inside an Arcium MPC circuit. Settlement pays out to unlinkable addresses. The market resolves; your trade never does."
            metric="0"
            metricLabel="bytes of your order flow on-chain"
            signal
          />
        </div>
      </div>
    </section>
  );
}

function ProblemCard({
  icon,
  label,
  title,
  body,
  metric,
  metricLabel,
  danger,
  signal,
}: {
  icon: React.ReactNode;
  label: string;
  title: string;
  body: string;
  metric: string;
  metricLabel: string;
  danger?: boolean;
  signal?: boolean;
}) {
  return (
    <div className="relative flex flex-col gap-6 bg-[var(--color-surface)] p-8 lg:p-10">
      <div className="flex items-center gap-2.5">
        {icon}
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-muted)]">
          {label}
        </span>
      </div>
      <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h3>
      <p className="text-[15px] leading-relaxed text-[var(--color-muted)]">{body}</p>
      <div className="mt-auto flex items-end gap-3 border-t border-[var(--color-border)] pt-6">
        <span
          className={`font-mono text-5xl font-light tracking-tight ${
            danger ? "text-[var(--color-danger)]" : signal ? "text-[var(--color-signal)]" : ""
          }`}
        >
          {metric}
        </span>
        <span className="pb-2 text-[12px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
          {metricLabel}
        </span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── HOW IT WORKS */

function HowItWorks() {
  const steps = [
    {
      n: "01",
      title: "Deposit",
      body: "Wrap USDC into a Token-2022 Confidential balance. On-chain observers see a deposit happened — not how much, not from whom.",
      tag: "Token-2022",
    },
    {
      n: "02",
      title: "Bet",
      body: "Your order is an encrypted commitment settled by an Arcium MPC circuit via Umbra SDK. Size, side, and entry wallet never leave plaintext.",
      tag: "Arcium + Umbra",
    },
    {
      n: "03",
      title: "Settle",
      body: "Resolution is public — a Pyth proof finalises the market. Your encrypted position gets folded against the outcome inside the same MPC circuit.",
      tag: "Pyth",
    },
    {
      n: "04",
      title: "Withdraw",
      body: "Payout routes to an unlinkable Solana address of your choice. No bridge exists between your exit and your original deposit.",
      tag: "Unlinkable",
    },
  ];

  return (
    <section id="how" className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>How it works</SectionEyebrow>
        <SectionHeading>
          One encrypted path.
          <br />
          <span className="text-[var(--color-muted)]">From deposit to payout.</span>
        </SectionHeading>
        <SectionLead>
          RAIVE composes three Solana primitives that only went live in the last
          90 days. You get institutional-grade privacy without leaving the chain.
        </SectionLead>

        <div className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-border)] md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div
              key={s.n}
              className="group flex flex-col gap-5 bg-[var(--color-surface)] p-6 transition hover:bg-[var(--color-elevated)]"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.22em] text-[var(--color-subtle)]">
                  {s.n}
                </span>
                <span className="rounded border border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
                  {s.tag}
                </span>
              </div>
              <h3 className="text-lg font-medium tracking-tight">{s.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                {s.body}
              </p>
            </div>
          ))}
        </div>

        <CodePeek />
      </div>
    </section>
  );
}

function CodePeek() {
  return (
    <div className="mt-16 grid gap-6 lg:grid-cols-[1fr_auto]">
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-elevated)] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--color-border-strong)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--color-border-strong)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--color-border-strong)]" />
          </div>
          <span className="font-mono text-[11px] text-[var(--color-subtle)]">
            shielded-bet.ts
          </span>
        </div>
        <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed">
          <code>
            <span className="text-[#c792ea]">import</span>{" "}
            <span className="text-[#89ddff]">{"{ "}</span>
            <span className="text-[#ffcb6b]">raive</span>
            <span className="text-[#89ddff]">{" }"}</span>{" "}
            <span className="text-[#c792ea]">from</span>{" "}
            <span className="text-[#c3e88d]">&quot;@raive/sdk&quot;</span>;
            {"\n\n"}
            <span className="text-[#676e95] italic">
              {"// 1. shielded deposit — only the deposit event is visible"}
            </span>
            {"\n"}
            <span className="text-[#c792ea]">const</span>{" "}
            <span className="text-[#ffcb6b]">vault</span> ={" "}
            <span className="text-[#c792ea]">await</span>{" "}
            <span className="text-[#ffcb6b]">raive</span>.
            <span className="text-[#82aaff]">deposit</span>({"{"}
            {"\n  "}amountUsdc: <span className="text-[#f78c6c]">500_000</span>,
            {"\n  "}from: <span className="text-[#ffcb6b]">wallet</span>,
            {"\n"}
            {"}"});
            {"\n\n"}
            <span className="text-[#676e95] italic">
              {"// 2. shielded bet — size & side stay inside the MPC circuit"}
            </span>
            {"\n"}
            <span className="text-[#c792ea]">const</span>{" "}
            <span className="text-[#ffcb6b]">bet</span> ={" "}
            <span className="text-[#c792ea]">await</span>{" "}
            <span className="text-[#ffcb6b]">raive</span>.
            <span className="text-[#82aaff]">bet</span>({"{"}
            {"\n  "}marketId: <span className="text-[#c3e88d]">&quot;btc_150k_may10&quot;</span>,
            {"\n  "}side: <span className="text-[#c3e88d]">&quot;YES&quot;</span>,{" "}
            <span className="text-[#676e95] italic">{"// encrypted"}</span>
            {"\n  "}amount: <span className="text-[#f78c6c]">250_000</span>,{" "}
            <span className="text-[#676e95] italic">{"// encrypted"}</span>
            {"\n  "}vault: <span className="text-[#ffcb6b]">vault</span>.id,
            {"\n"}
            {"}"});
            {"\n\n"}
            <span className="text-[#676e95] italic">
              {"// 3. settle — resolved by Pyth; payout routes to unlinkable address"}
            </span>
            {"\n"}
            <span className="text-[#c792ea]">await</span>{" "}
            <span className="text-[#ffcb6b]">raive</span>.
            <span className="text-[#82aaff]">claim</span>(
            <span className="text-[#ffcb6b]">bet</span>.id, {"{"} to:{" "}
            <span className="text-[#c3e88d]">&quot;DIFFERENT_WALLET_PUBKEY&quot;</span> {"}"});
            {"\n"}
          </code>
        </pre>
      </div>
      <div className="flex flex-col justify-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/60 p-6 lg:w-[320px]">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-muted)]">
          One SDK
        </span>
        <h4 className="text-lg font-medium tracking-tight">
          Three calls to the dark pool.
        </h4>
        <p className="text-[13px] leading-relaxed text-[var(--color-muted)]">
          No custom cryptography. No proof generation on your server. RAIVE wraps
          Arcium and Umbra behind a typed client you can ship in an afternoon.
        </p>
        <Link
          href="/docs"
          className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-signal)] transition hover:text-white"
        >
          Read the SDK docs
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── BUILT FOR */

function BuiltFor() {
  const personas = [
    {
      label: "Whales",
      title: "Trade at size without moving the book.",
      body: "Route a $5M YES ticket through Arcium MPC. Liquidity providers see a settled trade, not your side. No whale alerts. No front-running. No strategic leakage.",
      bullets: [
        "Size & side encrypted end-to-end",
        "Unlinkable entry and exit wallets",
        "Confidential SPL collateral",
      ],
    },
    {
      label: "AI agents",
      title: "Deploy alpha the copy-traders can't see.",
      body: "Agents pay per-tick for a private market feed over x402, trade on signal, and claim payouts through a fresh key. Strategy stays inside the model.",
      bullets: [
        "x402-gated encrypted market feed",
        "MCP skill: bet_on_raive",
        "Session keys via Swig for gasless execution",
      ],
    },
    {
      label: "Institutions",
      title: "Regulatory-grade privacy, on-chain settlement.",
      body: "Prime brokers, family offices, and market-neutral funds get KYT-compatible access through gated entrypoints — without becoming a public data source for everyone else.",
      bullets: [
        "Gated KYT/KYC at the vault edge",
        "Auditable proofs on request",
        "Solana-native 400ms settlement",
      ],
    },
  ];

  return (
    <section className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>Built for</SectionEyebrow>
        <SectionHeading>
          Traders who don&apos;t want
          <br />
          <span className="text-[var(--color-muted)]">to be the market signal.</span>
        </SectionHeading>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {personas.map((p) => (
            <div
              key={p.label}
              className="group relative flex flex-col gap-5 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-7 transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-elevated)]"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-signal)]">
                {p.label}
              </span>
              <h3 className="text-xl font-medium tracking-tight">{p.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                {p.body}
              </p>
              <ul className="mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] pt-5">
                {p.bullets.map((b) => (
                  <li
                    key={b}
                    className="flex items-center gap-2 text-[12.5px] text-[var(--color-muted)]"
                  >
                    <Check className="h-3 w-3 flex-none text-[var(--color-signal)]" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── PRIMITIVES */

function Primitives() {
  const rows = [
    {
      name: "Arcium",
      role: "MPC compute",
      desc: "Encrypted multiparty execution network. Mainnet Alpha shipped Feb 2026. Runs the circuit that clears your bet without revealing inputs.",
      tag: "Mainnet Alpha · Feb 2026",
    },
    {
      name: "Umbra SDK",
      role: "Shielded transfers",
      desc: "Production TypeScript client over Arcium MXE. Depositor and recipient addresses are unlinkable by construction.",
      tag: "Public SDK · Apr 2026",
    },
    {
      name: "Token-2022 Confidential",
      role: "Hidden balances",
      desc: "Solana's Confidential Transfer extension encrypts amounts at the token level. The fallback if the MPC layer ever degrades.",
      tag: "Mainnet · stable",
    },
    {
      name: "Pyth",
      role: "Oracle resolution",
      desc: "Pull oracle with sub-second price updates. Settles markets deterministically without trusting RAIVE operators.",
      tag: "Battle-tested",
    },
    {
      name: "Solana",
      role: "Settlement",
      desc: "400ms finality. The only L1 where an encrypted bet can clear at exchange latency.",
      tag: "L1",
    },
  ];

  return (
    <section id="primitives" className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>Primitives</SectionEyebrow>
        <SectionHeading>
          A stack that only exists
          <br />
          <span className="text-[var(--color-muted)]">because 2026 shipped it.</span>
        </SectionHeading>
        <SectionLead>
          RAIVE composes primitives that went live inside the last 90 days. We are
          not inventing cryptography — we are assembling it into the product it was
          always meant to become.
        </SectionLead>

        <div className="mt-16 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {rows.map((r, i) => (
            <div
              key={r.name}
              className={`grid gap-6 p-6 transition hover:bg-[var(--color-elevated)] sm:grid-cols-[180px_120px_1fr_auto] sm:items-center sm:p-7 ${
                i < rows.length - 1 ? "border-b border-[var(--color-border)]" : ""
              }`}
            >
              <span className="text-lg font-medium tracking-tight">{r.name}</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-signal)]">
                {r.role}
              </span>
              <p className="text-[13.5px] leading-relaxed text-[var(--color-muted)]">
                {r.desc}
              </p>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-subtle)]">
                {r.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── THESIS */

function Thesis() {
  const quotes = [
    {
      body: "We're seeing high-performance Solana founders showing a lot of interest in private trading technology.",
      who: "Matty Taylor",
      role: "Colosseum · Blockworks",
    },
    {
      body: "Privacy will be the most important moat in crypto — a winner-take-most effect.",
      who: "a16z Crypto",
      role: "Big Ideas 2026",
    },
    {
      body: "Opportunity markets: where private prediction markets let those who spot opportunities get paid by those who act on them.",
      who: "Messari",
      role: "Arcium · Umbra thesis",
    },
  ];

  return (
    <section id="thesis" className="relative border-b border-[var(--color-border)]">
      <div className="absolute inset-0 spotlight opacity-60" />
      <div className="relative mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>Thesis</SectionEyebrow>
        <SectionHeading>
          Privacy is the next moat.
          <br />
          <span className="text-[var(--color-muted)]">We agree with the smart money.</span>
        </SectionHeading>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {quotes.map((q) => (
            <figure
              key={q.who}
              className="flex flex-col gap-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-7"
            >
              <Sparkles className="h-4 w-4 text-[var(--color-signal)]" />
              <blockquote className="text-[16px] leading-snug tracking-[-0.01em]">
                &ldquo;{q.body}&rdquo;
              </blockquote>
              <figcaption className="mt-auto border-t border-[var(--color-border)] pt-4">
                <div className="text-[13px] font-medium text-[var(--color-accent)]">
                  {q.who}
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
                  {q.role}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── MARKETS */

function Markets() {
  const markets = [
    {
      q: "BTC closes above $150,000 on May 10, 2026",
      probability: "0.▓▓",
      liquidity: "$▓▓▓K",
      resolves: "16d",
      oracle: "Pyth · BTC/USD",
    },
    {
      q: "Solana monthly active wallets > 40M in Q2 2026",
      probability: "0.▓▓",
      liquidity: "$▓▓▓K",
      resolves: "42d",
      oracle: "Dune verified",
    },
    {
      q: "US CPI YoY > 3.2% in the April 2026 print",
      probability: "0.▓▓",
      liquidity: "$▓▓K",
      resolves: "6d",
      oracle: "Chainlink · BLS",
    },
    {
      q: "Arcium mainnet hits 1M encrypted txs by Jun 30",
      probability: "0.▓▓",
      liquidity: "$▓▓K",
      resolves: "64d",
      oracle: "Arcium program",
    },
  ];

  return (
    <section id="markets" className="border-b border-[var(--color-border)]">
      <div className="mx-auto max-w-6xl px-6 py-28 lg:py-36">
        <SectionEyebrow>Markets</SectionEyebrow>
        <SectionHeading>
          Liquidity and flow,
          <br />
          <span className="text-[var(--color-muted)]">stripped of identity.</span>
        </SectionHeading>
        <SectionLead>
          The question, the oracle, and the resolution are public. The probability
          is discoverable from aggregate flow. Everything else stays encrypted.
        </SectionLead>

        <div className="mt-14 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="hidden grid-cols-[1.4fr_120px_120px_120px_140px] gap-4 border-b border-[var(--color-border)] bg-[var(--color-elevated)] px-6 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-subtle)] sm:grid">
            <span>Question</span>
            <span className="text-right">Implied YES</span>
            <span className="text-right">Liquidity</span>
            <span className="text-right">Resolves</span>
            <span className="text-right">Oracle</span>
          </div>
          {markets.map((m, i) => (
            <div
              key={m.q}
              className={`group grid gap-4 px-6 py-5 transition hover:bg-[var(--color-elevated)] sm:grid-cols-[1.4fr_120px_120px_120px_140px] sm:items-center ${
                i < markets.length - 1 ? "border-b border-[var(--color-border)]" : ""
              }`}
            >
              <span className="text-[14px] leading-snug text-[var(--color-accent)]">
                {m.q}
              </span>
              <span className="font-mono text-[14px] text-[var(--color-signal)] sm:text-right ciphertext">
                {m.probability}
              </span>
              <span className="font-mono text-[13px] text-[var(--color-muted)] sm:text-right ciphertext">
                {m.liquidity}
              </span>
              <span className="font-mono text-[12px] text-[var(--color-muted)] sm:text-right">
                {m.resolves}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-subtle)] sm:text-right">
                {m.oracle}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-4 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--color-subtle)]">
          Preview · mainnet beta opens with 8 curated markets
        </p>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── CLOSING */

function Closing() {
  return (
    <section id="access" className="relative border-b border-[var(--color-border)]">
      <div className="absolute inset-0 grid-bg opacity-40" />
      <div className="absolute inset-0 spotlight" />
      <div className="relative mx-auto max-w-3xl px-6 py-28 text-center lg:py-36">
        <SectionEyebrow centered>Early access</SectionEyebrow>
        <h2 className="mt-4 text-balance text-[48px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[64px]">
          First 500 traders.
          <br />
          <span className="text-[var(--color-muted)]">Shielded from the rest.</span>
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-[var(--color-muted)]">
          We are inviting the first cohort onto the dark pool in May 2026. Drop
          your email. You&apos;ll get a signed invitation, a devnet vault, and
          direct access to the team.
        </p>
        <div className="mt-10">
          <Waitlist />
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
          <span>Solana Frontier Hackathon · Cohort 5</span>
          <span className="text-[var(--color-border-strong)]">◆</span>
          <span>Mainnet beta · May 2026</span>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────── FOOTER */

function Footer() {
  return (
    <footer>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Logo />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
            Dark-pool prediction markets · built on Solana
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[var(--color-muted)]">
          <Link href="#problem" className="hover:text-[var(--color-accent)]">
            Problem
          </Link>
          <Link href="#how" className="hover:text-[var(--color-accent)]">
            How it works
          </Link>
          <Link href="#thesis" className="hover:text-[var(--color-accent)]">
            Thesis
          </Link>
          <Link
            href="https://x.com"
            className="hover:text-[var(--color-accent)]"
            target="_blank"
            rel="noreferrer"
          >
            Twitter
          </Link>
          <Link
            href="https://github.com"
            className="hover:text-[var(--color-accent)]"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </Link>
        </div>
        <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--color-subtle)]">
          © {new Date().getFullYear()} · RAIVE Labs
        </div>
      </div>
    </footer>
  );
}

/* ─────────────────────────────────────────────────────────── SHARED */

function SectionEyebrow({
  children,
  centered,
}: {
  children: React.ReactNode;
  centered?: boolean;
}) {
  return (
    <p
      className={`font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--color-signal)] ${
        centered ? "text-center" : ""
      }`}
    >
      {children}
    </p>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-4 text-balance text-[40px] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[56px]">
      {children}
    </h2>
  );
}

function SectionLead({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-[var(--color-muted)]">
      {children}
    </p>
  );
}
