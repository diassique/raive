import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_DOMAIN: z.string().min(1).default("localhost:3000"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000,http://localhost:3001"),

  SOLANA_CLUSTER: z
    .enum(["mainnet-beta", "devnet", "testnet"])
    .default("devnet"),
  SOLANA_RPC_URL: z
    .string()
    .url()
    .default("https://api.devnet.solana.com"),

  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24 * 30),
  /**
   * Sessions whose `last_seen_at` is older than this become invalid even if
   * `expires_at` is still in the future. Banking-class defence — a stolen
   * cookie that goes unused for a week is worthless.
   */
  SESSION_IDLE_TIMEOUT_HOURS: z.coerce.number().int().positive().default(24 * 7),
  /** How often the in-process janitor runs the cleanup sweep. */
  CLEANUP_INTERVAL_MINUTES: z.coerce.number().int().positive().default(60),
  MAGIC_LINK_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  SIWS_NONCE_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  EMAIL_FROM: z.string().default("hello@raive.markets"),

  RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_READ_PER_MINUTE: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_WRITE_PER_MINUTE: z.coerce.number().int().positive().default(60),

  /**
   * Comma-separated list of Solana wallet pubkeys allowed to call admin
   * endpoints (create market, set status, set on_chain_pubkey). Empty by
   * default — admin routes return 403 unless an authenticated wallet
   * subject is on this list.
   */
  ADMIN_PUBKEYS: z.string().default(""),
});

export type Config = z.infer<typeof configSchema> & {
  corsOrigins: string[];
  adminPubkeys: string[];
  isProduction: boolean;
  isDevelopment: boolean;
};

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const data = result.data;
  return {
    ...data,
    corsOrigins: data.CORS_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    adminPubkeys: data.ADMIN_PUBKEYS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    isProduction: data.NODE_ENV === "production",
    isDevelopment: data.NODE_ENV === "development",
  };
}
