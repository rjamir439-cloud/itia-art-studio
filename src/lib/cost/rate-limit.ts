// Per-wallet rate limit / daily cap (CLAUDE.md §4.4, §7 Cost controls).
// Enforced server-side. SECURITY: the caller MUST pass the wallet address from
// the server SIWE session — never a client-supplied id — so no one can bypass
// their cap by changing a request value (same principle as gating).
import { APP_CONFIG } from "@/config/app";
import { getEffectiveRateLimit } from "@/lib/db/settings";
import { countUsageForWalletSince } from "@/lib/db/usage-log";

export interface RateLimitResult {
  allowed: boolean;
  used: number;
  limit: number;
  windowMs: number;
}

export async function checkRateLimit(
  walletAddress: string,
): Promise<RateLimitResult> {
  // Limit is the DB override if set, else the config default (CLAUDE.md step 9).
  const limit = await getEffectiveRateLimit();
  const { windowMs } = APP_CONFIG.rateLimit;
  const since = Date.now() - windowMs;
  const used = await countUsageForWalletSince(walletAddress, since);
  return { allowed: used < limit, used, limit, windowMs };
}
