// Admin usage + cost stats (CLAUDE.md §7 Admin panel).
// Admin-only via wallet allowlist + SIWE session. 403 if not an admin.
import { NextResponse } from "next/server";

import { getAdminAddress } from "@/lib/admin/allowlist";
import { getEffectiveBudgetCap } from "@/lib/db/settings";
import { getUsageStats } from "@/lib/db/usage-log";

export async function GET() {
  const admin = await getAdminAddress();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const stats = await getUsageStats(25);
  const budgetCap = await getEffectiveBudgetCap();

  return NextResponse.json({
    totalCount: stats.totalCount,
    totalSpend: stats.totalSpend,
    budgetCap,
    perWallet: stats.perWallet,
    recent: stats.recent,
  });
}
