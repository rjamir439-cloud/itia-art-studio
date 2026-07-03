// App-level config (CLAUDE.md §6, §7 Cost controls).
// Non-secret app constants live here; secrets stay in env (server-side only).
// These cost caps have sensible defaults now and become admin-editable in step 9
// (they will be overridable from the settings DB).

export const APP_CONFIG = {
  rateLimit: {
    // Max generations per wallet within the rolling window.
    perWalletPerDay: 30,
    windowMs: 24 * 60 * 60 * 1000,
  },
  budget: {
    // Global spend cap (USD) across all holders, and the fraction at which we
    // start warning in the logs.
    capUsd: 25,
    warnThreshold: 0.8,
  },
};
