// ITIA Style B — effect fragments (SEALED, namespaced "b-*").
// Lighting/finish accents only — never change identity or silhouette (CLAUDE.md §7).
// Distinct Style B vocabulary only.
import type { StyleFragment } from "../types";

export const effects: StyleFragment[] = [
  {
    id: "b-neon-bloom",
    label: "Neon bloom",
    prompt: "vivid neon bloom with glowing halos around bright light sources",
  },
  {
    id: "b-chromatic",
    label: "Chromatic split",
    prompt:
      "subtle chromatic-aberration colour split along high-contrast edges",
  },
  {
    id: "b-scanlines",
    label: "Scanline grain",
    prompt: "fine retro scanline grain and a faint CRT shimmer over the image",
  },
  {
    id: "b-laser-haze",
    label: "Laser haze",
    prompt: "atmospheric laser haze with thin coloured light beams cutting the dark",
  },
];
