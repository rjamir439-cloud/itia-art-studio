// ITIA Style A — effect fragments (SEALED, namespaced "a-*").
// Lighting/finish accents only — they never change identity or silhouette
// (CLAUDE.md §7). Seeded from /reference lighting & colour-harmony wording.
import type { StyleFragment } from "../types";

export const effects: StyleFragment[] = [
  {
    id: "a-golden-hour",
    label: "Golden hour",
    prompt:
      "warm golden-hour glow with soft directional light and gentle lens warmth",
  },
  {
    id: "a-neon-rim",
    label: "Neon rim light",
    prompt:
      "a cool neon rim light tracing the silhouette against deeper shadows",
  },
  {
    id: "a-soft-bokeh",
    label: "Soft bokeh",
    prompt: "dreamy soft bokeh highlights with a shallow, cinematic depth of field",
  },
  {
    id: "a-dramatic-contrast",
    label: "Dramatic contrast",
    prompt:
      "high dramatic contrast with sculpted highlights and rich, deep shadow tones",
  },
];
