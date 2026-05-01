# syntax=docker/dockerfile:1.7

# ─── Stage 1: install workspace deps (cached unless lockfile changes) ─────────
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

# ─── Stage 2: build the api bundle via tsup ──────────────────────────────────
FROM deps AS build
COPY packages packages
COPY apps/api apps/api

RUN pnpm --filter @raive/api build

# `pnpm deploy --legacy` produces a self-contained directory at /out with all
# prod deps resolved to real files (no symlinks). The `--legacy` flag is
# required since pnpm v10, which by default only deploys workspaces with
# `inject-workspace-packages=true` — we don't use injection.
RUN pnpm --filter=@raive/api --prod --legacy deploy /out

# ─── Stage 3: runtime ────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app

# Curl for HEALTHCHECK; tini for clean signal handling under Docker.
RUN apk add --no-cache curl tini && \
    addgroup -g 1001 -S raive && \
    adduser -S -u 1001 -G raive raive

COPY --from=build --chown=raive:raive /out /app

ENV NODE_ENV=production
ENV PORT=4000

USER raive
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
    CMD curl -fsS http://127.0.0.1:4000/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/index.js"]
