# syntax=docker/dockerfile:1.7

# ─── Stage 1: install deps ───────────────────────────────────────────────────
FROM node:22-alpine AS deps
RUN corepack enable && corepack prepare pnpm@10.30.1 --activate
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json* ./
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ─── Stage 2: build (NEXT_PUBLIC_* must be present at build time) ────────────
FROM deps AS build

# Public env vars are *baked into the JS bundle at build time*. They MUST be
# passed via build args; setting them at runtime has no effect for Next.js.
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ARG NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
ARG NEXT_PUBLIC_RAIVE_PROGRAM_ID=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SOLANA_RPC_URL=$NEXT_PUBLIC_SOLANA_RPC_URL
ENV NEXT_PUBLIC_RAIVE_PROGRAM_ID=$NEXT_PUBLIC_RAIVE_PROGRAM_ID

COPY packages packages
COPY apps/web apps/web

RUN pnpm --filter @raive/web build

# ─── Stage 3: runtime — Next.js standalone ────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app

RUN apk add --no-cache curl tini && \
    addgroup -g 1001 -S raive && \
    adduser -S -u 1001 -G raive raive

# Next standalone server bundle expects these three trees in /app:
#   - server.js + minimal node_modules at root
#   - .next/static (CSS, JS chunks)
#   - public (favicon, etc.)
COPY --from=build --chown=raive:raive /repo/apps/web/.next/standalone ./
COPY --from=build --chown=raive:raive /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=raive:raive /repo/apps/web/public ./apps/web/public

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1

USER raive
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=15s --retries=3 \
    CMD curl -fsS http://127.0.0.1:3000/ -o /dev/null || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/web/server.js"]
