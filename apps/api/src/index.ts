// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Dias Mukash

import "dotenv/config";
import { serve } from "@hono/node-server";
import { app, container } from "./app";

const port = Number(process.env.PORT) || 4000;

console.log(`RAIVE API running on http://localhost:${port}`);

serve({ fetch: app.fetch, port });

// In-process janitor: purges expired sessions, idle sessions, magic-link
// tokens, and SIWS nonces. Move to a dedicated worker with row-level locks
// once we scale past a single API instance.
const cleanupIntervalMs =
  container.config.CLEANUP_INTERVAL_MINUTES * 60 * 1000;

let cleanupInFlight = false;
const runCleanup = async () => {
  if (cleanupInFlight) return;
  cleanupInFlight = true;
  try {
    const report = await container.services.cleanup.runOnce();
    if (report.sessions || report.magicLinks || report.siwsNonces) {
      console.log(
        `[cleanup] sessions=${report.sessions} magic_links=${report.magicLinks} siws_nonces=${report.siwsNonces}`,
      );
    }
  } catch (err) {
    console.error("[cleanup] failed:", err);
  } finally {
    cleanupInFlight = false;
  }
};

// One sweep at boot so stale rows don't linger up to a full interval.
void runCleanup();
const cleanupTimer = setInterval(runCleanup, cleanupIntervalMs);
cleanupTimer.unref();

const shutdown = (signal: NodeJS.Signals) => {
  console.log(`[shutdown] received ${signal}, stopping janitor`);
  clearInterval(cleanupTimer);
  process.exit(0);
};
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
