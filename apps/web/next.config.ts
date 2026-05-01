import path from "node:path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const solanaRpc =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

/**
 * Content-Security-Policy. We split dev/prod because Turbopack and Next's
 * dev runtime need `'unsafe-eval'` and `'unsafe-inline'` (HMR + React refresh
 * inject inline scripts/styles). Production gets the locked-down version.
 *
 * connect-src lists every origin the browser is allowed to talk to:
 *   - 'self' for our own routes
 *   - the API origin (configured via NEXT_PUBLIC_API_URL)
 *   - the Solana RPC (devnet by default; mainnet/Helius/Triton swap via env)
 *   - wss:* for wallet-adapter websocket transports
 *
 * img-src includes data: and blob: because wallet-adapter ships icons as
 * inline data URIs.
 */
function buildCsp(): string {
  // Next.js 15 App Router emits one inline <script> per request that calls
  // `self.__next_f.push(...)` to seed streaming hydration data. The contents
  // are per-render, so they can't be CSP-hashed. Strict CSP would require
  // middleware to inject a per-request nonce on every render — overkill for
  // hackathon timing, so we accept 'unsafe-inline' for scripts and rely on
  // input sanitisation + React's auto-escaping at the framework layer.
  const scriptSrc = isDev
    ? "'self' 'unsafe-eval' 'unsafe-inline'"
    : "'self' 'unsafe-inline' 'wasm-unsafe-eval'";

  const styleSrc = "'self' 'unsafe-inline'"; // tailwind + Next inline styles

  const connectSrc = [
    "'self'",
    apiUrl,
    solanaRpc,
    "wss:",
    "https:",
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    isDev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: buildCsp() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // HSTS only meaningful on HTTPS. Browsers ignore it over plain HTTP, but we
  // gate on isDev anyway to avoid setting an unnecessary header in local dev.
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Self-contained server bundle — drops node_modules size from ~1GB to ~50MB
  // in the Docker runtime image. Required for our Hetzner deploy.
  output: "standalone",
  turbopack: {
    root: path.join(import.meta.dirname, "..", ".."),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
