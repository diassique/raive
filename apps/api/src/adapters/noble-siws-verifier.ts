import { ed25519 } from "@noble/curves/ed25519";
import bs58 from "bs58";
import type {
  SiwsVerifier,
  SiwsVerifyArgs,
  SiwsVerifyResult,
} from "@raive/core";

/**
 * ed25519 verifier for Sign-in-with-Solana messages. Anyone can craft a
 * SIWS-shaped message; the wallet's signature is what makes it trustworthy.
 *
 * Validates: pubkey in body matches claimed wallet; nonce matches the one we
 * issued; `Issued At` / `Expiration Time` window covers `now` (with a 60s
 * forward-skew tolerance); ed25519 signature over the canonical UTF-8 bytes.
 */
export class NobleSiwsVerifier implements SiwsVerifier {
  async verify(args: SiwsVerifyArgs): Promise<SiwsVerifyResult> {
    if (!args.message.includes(args.walletAddress)) {
      return { ok: false, reason: "malformed_message" };
    }
    if (!args.message.includes(`Nonce: ${args.expectedNonce}`)) {
      return { ok: false, reason: "nonce_mismatch" };
    }

    const issuedAt = parseLine(args.message, "Issued At");
    const expirationTime = parseLine(args.message, "Expiration Time");
    if (!issuedAt) return { ok: false, reason: "malformed_message" };
    if (issuedAt.getTime() > args.now.getTime() + 60_000) {
      return { ok: false, reason: "message_not_yet_valid" };
    }
    if (expirationTime && expirationTime.getTime() < args.now.getTime()) {
      return { ok: false, reason: "message_expired" };
    }

    let pubkeyBytes: Uint8Array;
    let signatureBytes: Uint8Array;
    try {
      pubkeyBytes = bs58.decode(args.walletAddress);
    } catch {
      return { ok: false, reason: "malformed_message" };
    }
    if (pubkeyBytes.length !== 32) {
      return { ok: false, reason: "malformed_message" };
    }
    try {
      signatureBytes = decodeSignature(args.signature);
    } catch {
      return { ok: false, reason: "signature_invalid" };
    }
    if (signatureBytes.length !== 64) {
      return { ok: false, reason: "signature_invalid" };
    }

    const messageBytes = new TextEncoder().encode(args.message);
    const ok = ed25519.verify(signatureBytes, messageBytes, pubkeyBytes);
    return ok ? { ok: true } : { ok: false, reason: "signature_invalid" };
  }
}

function parseLine(message: string, key: string): Date | null {
  const re = new RegExp(`^${key}: (.+)$`, "m");
  const match = message.match(re);
  if (!match) return null;
  const d = new Date(match[1].trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

// Phantom returns base58; some wallets return base64. Try base58 then fall back.
function decodeSignature(value: string): Uint8Array {
  try {
    const decoded = bs58.decode(value);
    if (decoded.length === 64) return decoded;
  } catch {
    // fall through to base64
  }
  const buf = Buffer.from(value, "base64");
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}
