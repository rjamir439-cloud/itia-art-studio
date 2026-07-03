// Gating configuration (CLAUDE.md §7 Token-gating, §10 Pending).
// These are the ONLY values that change when the real contract details arrive.
// All placeholders until provided — do not hardcode logic elsewhere.

export const GATING_CONFIG = {
  // ERC-1155 contract address on Ethereum mainnet (placeholder).
  CONTRACT: "0x0000000000000000000000000000000000000000" as const,
  // Allowed token id(s) that grant access (placeholder).
  ALLOWED_IDS: [] as bigint[],
  // Minimum balance across allowed ids to be considered a holder (placeholder).
  MIN_BALANCE: 1n,
  // Chain id — Ethereum mainnet.
  CHAIN_ID: 1,
};
