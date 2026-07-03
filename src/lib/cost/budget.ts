// Global budget guard + alert threshold (CLAUDE.md §4.4, §7 Cost controls).
// Central keys pay for all holders, so cumulative spend is capped service-wide.
import { APP_CONFIG } from "@/config/app";
import { getEffectiveBudgetCap } from "@/lib/db/settings";
import { sumEstimatedCost } from "@/lib/db/usage-log";

// Rough per-provider cost estimate (USD) per generation. Used both to accumulate
// spend in the usage log and to guard the global budget. Refined later if needed.
const ESTIMATED_COST_USD: Record<string, number> = {
  gemini: 0.003, // Flash image — volume/cost
  openai: 0.04, // gpt-image-2
};

export function estimateCost(provider: string): number {
  return ESTIMATED_COST_USD[provider] ?? 0.01;
}

export interface BudgetResult {
  allowed: boolean;
  spent: number;
  cap: number;
}

export async function checkBudget(): Promise<BudgetResult> {
  // Cap is the DB override if set, else the config default (CLAUDE.md step 9).
  const capUsd = await getEffectiveBudgetCap();
  const { warnThreshold } = APP_CONFIG.budget;
  const spent = await sumEstimatedCost();

  if (spent >= capUsd * warnThreshold && spent < capUsd) {
    console.warn(
      `[budget] approaching global cap: $${spent.toFixed(3)} / $${capUsd} ` +
        `(${Math.round((spent / capUsd) * 100)}%).`,
    );
  }

  return { allowed: spent < capUsd, spent, cap: capUsd };
}
