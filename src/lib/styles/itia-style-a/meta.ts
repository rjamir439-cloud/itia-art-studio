// ITIA Style A — meta. Provider is bound per style here (CLAUDE.md §7).
// This is the source of truth for the model: default provider Gemini, default
// model Nano Banana 2 (gemini-3.1-flash-image, the current Flash image model).
import type { StyleMeta } from "../types";

export const meta: StyleMeta = {
  id: "itia-style-a",
  displayName: "ITIA Style A",
  thumbnail: undefined,
  provider: "gemini",
  model: "gemini-3.1-flash-image",
  enabled: true,
  order: 1,
};
