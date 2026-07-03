// Encrypted, cookie-based session via iron-session (CLAUDE.md §3 Auth, §7).
// No database — Phase 1 keeps the session entirely in a signed/encrypted cookie.
// SESSION_SECRET (>= 32 chars) lives only in env, server-side (CLAUDE.md §4.1).
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  // Short-lived nonce issued by /api/auth/nonce, consumed by /api/auth/verify.
  nonce?: string;
  // Set only after a valid SIWE signature is verified server-side.
  siwe?: {
    address: string;
    chainId: number;
  };
}

export const sessionOptions = {
  password: process.env.SESSION_SECRET as string,
  cookieName: "itia-studio-session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  },
};

export async function getSession() {
  return getIronSession<SessionData>(cookies(), sessionOptions);
}
