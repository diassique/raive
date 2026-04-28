export interface SiwsVerifyArgs {
  /** Full signed message (includes domain, nonce, issued-at, expiration). */
  message: string;
  /** Base58 Solana public key of the signer. */
  walletAddress: string;
  /** Base58 or base64 ed25519 signature. */
  signature: string;
  /** Nonce we issued and expect to see inside the message. */
  expectedNonce: string;
  /** Clock used to validate `Issued At` / `Expiration Time`. */
  now: Date;
}

export interface SiwsVerifyResult {
  ok: boolean;
  /** Populated when `ok` is false; machine-readable reason. */
  reason?:
    | "signature_invalid"
    | "nonce_mismatch"
    | "message_expired"
    | "message_not_yet_valid"
    | "domain_mismatch"
    | "malformed_message";
}

/**
 * Sign-in-with-Solana verification port. The dev adapter is a trust-the-client
 * stub that emits a warning; the prod adapter verifies an ed25519 signature
 * over the canonical SIWS message.
 */
export interface SiwsVerifier {
  verify(args: SiwsVerifyArgs): Promise<SiwsVerifyResult>;
}
