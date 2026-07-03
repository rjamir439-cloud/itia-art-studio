// Admin auth = wallet allowlist (CLAUDE.md §7 Admin panel).
// Admin = (a) a valid SIWE session AND (b) the session address is in ADMIN_WALLETS.
// SECURITY: the address must come from the server session, never the client. No
// client value can make someone an admin (same principle as gating, §4.2).
import { getSession } from "@/lib/auth/session";

// Comma-separated wallet addresses from env, normalized to lowercase.
export function getAdminWallets(): string[] {
  return (process.env.ADMIN_WALLETS ?? "")
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminAddress(address: string | undefined | null): boolean {
  if (!address) return false;
  return getAdminWallets().includes(address.toLowerCase());
}

// Resolves the admin address from the SIWE session, or null if not an admin.
export async function getAdminAddress(): Promise<string | null> {
  const session = await getSession();
  const address = session.siwe?.address;
  return isAdminAddress(address) ? (address as string) : null;
}
