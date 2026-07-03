// ITIA Style B — meta. Provider is bound per style here (CLAUDE.md §7).
// Bound to OpenAI (gpt-image-2) to exercise per-style provider variety; both
// providers are dry-run until keys arrive.
import type { StyleMeta } from "../types";

export const meta: StyleMeta = {
  id: "itia-style-b",
  displayName: "ITIA Style B — Neon Nocturne",
  thumbnail: undefined,
  provider: "openai",
  model: "gpt-image-2",
  enabled: true,
  order: 2,
};
