"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import type { MessageSignerWalletAdapter } from "@solana/wallet-adapter-base";
import { api, ApiError } from "./api";

const BROADCAST_CHANNEL = "raive.session";
const REVALIDATE_INTERVAL_MS = 5 * 60 * 1000; // 5 min — cheap server hit, catches server-side revoke
type BroadcastEvent = { type: "signed-in" } | { type: "signed-out" };

export interface AuthState {
  /** Subject of the active session, or null if anonymous. */
  subject: { kind: "wallet" | "email"; value: string } | null;
  /** ISO expiration of the active session, or null. */
  expiresAt: string | null;
}

interface AuthContextValue extends AuthState {
  status: "idle" | "authenticating" | "ready" | "error";
  error: string | null;

  /** Whether a server-confirmed session is currently active. */
  isAuthenticated: boolean;

  /** Connect Solana wallet → SIWS challenge → wallet signature → session cookie. */
  signInWithWallet: () => Promise<void>;

  /** Email magic-link request (no session yet — user clicks link to get one). */
  requestMagicLink: (email: string) => Promise<void>;

  /** Consume a magic-link token (e.g. after redirect from email). */
  verifyMagicLink: (token: string) => Promise<void>;

  /** Drop session locally + revoke server-side. */
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const wallet = useWallet();
  const [state, setState] = useState<AuthState>({
    subject: null,
    expiresAt: null,
  });
  const [status, setStatus] = useState<AuthContextValue["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  // Session token lives in an HttpOnly cookie — JS can never read it. We just
  // ask the server who we are; on 401/403 we go anonymous, on network errors
  // we stay in whatever state we were in (offline / server hiccup).
  const refreshSession = useCallback(async () => {
    try {
      const info = await api.session();
      setState({ subject: info.session.subject, expiresAt: null });
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setState({ subject: null, expiresAt: null });
      }
    } finally {
      setStatus("ready");
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // Cross-tab sync — sign-in/out in any tab triggers a fresh /v1/session
  // fetch in every other tab. Payload isn't trusted; server is the source of truth.
  useEffect(() => {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      return;
    }
    const channel = new BroadcastChannel(BROADCAST_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = () => void refreshSession();
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [refreshSession]);

  // Light polling + visibility/focus revalidation so server-side revocations
  // (admin sign-out, idle timeout) propagate without requiring a reload.
  const isAuthenticated = state.subject !== null;
  useEffect(() => {
    if (!isAuthenticated) return;
    if (typeof window === "undefined") return;

    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      void refreshSession();
    };

    const interval = window.setInterval(tick, REVALIDATE_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") void refreshSession();
    };
    const onFocus = () => void refreshSession();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [isAuthenticated, refreshSession]);

  const announce = useCallback((evt: BroadcastEvent) => {
    channelRef.current?.postMessage(evt);
  }, []);

  const signInWithWallet = useCallback(async () => {
    setError(null);
    setStatus("authenticating");
    try {
      // wallet-adapter's React mirrors (`publicKey`, `signMessage`) lag the
      // underlying adapter by one render. If this fires in the same tick that
      // `connect()` resolved, fall back to the live adapter to dodge the race.
      const adapter = wallet.wallet?.adapter as
        | MessageSignerWalletAdapter
        | undefined;
      const publicKey = wallet.publicKey ?? adapter?.publicKey ?? null;
      if (!publicKey) throw new Error("Wallet is not connected");

      const signMessage = wallet.signMessage
        ? wallet.signMessage
        : adapter && typeof adapter.signMessage === "function"
          ? (msg: Uint8Array) => adapter.signMessage(msg)
          : null;
      if (!signMessage) {
        throw new Error("This wallet does not support message signing");
      }

      const walletAddress = publicKey.toBase58();

      const challenge = await api.siwsChallenge(walletAddress);

      const messageBytes = new TextEncoder().encode(challenge.message);
      const signatureBytes = await signMessage(messageBytes);

      const signed = await api.siwsVerify({
        walletAddress,
        message: challenge.message,
        signature: bytesToBase58(signatureBytes),
      });

      setState({ subject: signed.subject, expiresAt: signed.expiresAt });
      setStatus("ready");
      announce({ type: "signed-in" });
    } catch (err) {
      setStatus("error");
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Sign-in failed";
      setError(message);
      throw err;
    }
  }, [wallet, announce]);

  const requestMagicLink = useCallback(async (email: string) => {
    setError(null);
    await api.requestMagicLink(email);
  }, []);

  const verifyMagicLink = useCallback(
    async (token: string) => {
      setError(null);
      setStatus("authenticating");
      try {
        const signed = await api.verifyMagicLink(token);
        setState({ subject: signed.subject, expiresAt: signed.expiresAt });
        setStatus("ready");
        announce({ type: "signed-in" });
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Magic-link verification failed");
        throw err;
      }
    },
    [announce],
  );

  const signOut = useCallback(async () => {
    try {
      await api.revokeSession();
    } catch {
      // server may have already cleared us — proceed locally either way
    }
    setState({ subject: null, expiresAt: null });
    announce({ type: "signed-out" });
    if (wallet.connected) {
      try {
        await wallet.disconnect();
      } catch {
        /* ignore */
      }
    }
    // Drop the adapter selection too — otherwise `wallet?.adapter` keeps
    // pointing at Phantom and the next sign-in click hits WalletButtons'
    // immediate-runFlow shortcut before the adapter has settled, racing into
    // a "Wallet is not connected" error.
    try {
      wallet.select(null);
    } catch {
      /* ignore */
    }
  }, [wallet, announce]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      status,
      error,
      isAuthenticated: state.subject !== null,
      signInWithWallet,
      requestMagicLink,
      verifyMagicLink,
      signOut,
    }),
    [state, status, error, signInWithWallet, requestMagicLink, verifyMagicLink, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesToBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits: number[] = [];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      const x = digits[j] * 256 + carry;
      digits[j] = x % 58;
      carry = Math.floor(x / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let out = "";
  for (let i = 0; i < zeros; i++) out += "1";
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58_ALPHABET[digits[i]];
  return out;
}
