import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node22",
  clean: true,
  // Bundle our workspace packages so runtime doesn't try to load TS sources
  // from node_modules (pnpm symlinks them and Node 22's TS-stripping breaks
  // when they live under node_modules).
  noExternal: [/^@raive\//],
  // Big native/transitive deps stay external — they ship CJS that uses
  // dynamic `require`, which an ESM bundle can't safely inline. They're
  // installed via pnpm into the runtime container's node_modules.
  external: [
    "@coral-xyz/anchor",
    "@solana/web3.js",
    "@solana/spl-token",
    "drizzle-orm",
    "@neondatabase/serverless",
  ],
});
