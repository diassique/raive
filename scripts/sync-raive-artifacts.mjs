// Mirror the freshly-built IDL + TS types from target/ into the web app's
// reachable path. Run after `node scripts/generate-raive-idl.mjs` (or after a
// successful `anchor build`) so the frontend picks up the latest interface.
//
// Run: node scripts/sync-raive-artifacts.mjs

import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");

const SOURCES = [
  {
    from: resolve(REPO_ROOT, "target/idl/raive.json"),
    to: resolve(REPO_ROOT, "apps/web/src/lib/raive-idl.json"),
  },
  {
    from: resolve(REPO_ROOT, "target/idl/raive.json"),
    to: resolve(REPO_ROOT, "apps/api/src/lib/raive-idl.json"),
  },
  {
    from: resolve(REPO_ROOT, "target/types/raive.ts"),
    to: resolve(REPO_ROOT, "apps/web/src/lib/raive-types.ts"),
  },
];

for (const { from, to } of SOURCES) {
  if (!existsSync(from)) {
    console.error(`✗ missing source: ${from}`);
    console.error(`  run: node scripts/generate-raive-idl.mjs && anchor idl type ...`);
    process.exit(1);
  }
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  console.log(`✓ ${to.replace(REPO_ROOT, ".")}`);
}
