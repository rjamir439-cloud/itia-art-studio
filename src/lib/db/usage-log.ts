// Usage / generation log (CLAUDE.md §7 Database).
// Logged from day one — this same log seeds the Phase 2 point system, so keep it
// clean and stable. rate-limit and budget both aggregate from this single log.
import { getDb, type UsageRow, type UsageStats } from "./client";

export interface LogUsageInput {
  walletAddress: string;
  styleId: string;
  mode: string;
  provider: string;
  success: boolean;
  estimatedCost: number;
}

// Wallet addresses are normalized so counts can't be split by casing.
function normalize(address: string): string {
  return address.toLowerCase();
}

export async function logUsage(input: LogUsageInput): Promise<void> {
  const row: UsageRow = {
    walletAddress: normalize(input.walletAddress),
    createdAt: Date.now(),
    styleId: input.styleId,
    mode: input.mode,
    provider: input.provider,
    success: input.success,
    estimatedCost: input.estimatedCost,
  };
  await getDb().insertUsage(row);
}

export async function countUsageForWalletSince(
  walletAddress: string,
  sinceMs: number,
): Promise<number> {
  return getDb().countUsageForWalletSince(normalize(walletAddress), sinceMs);
}

export async function sumEstimatedCost(): Promise<number> {
  return getDb().sumEstimatedCost();
}

export async function getUsageStats(recentLimit = 25): Promise<UsageStats> {
  return getDb().getUsageStats(recentLimit);
}
