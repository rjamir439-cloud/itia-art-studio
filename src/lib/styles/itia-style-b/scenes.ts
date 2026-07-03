// ITIA Style B — scene / subject fragments (SEALED, namespaced "b-*").
// Scenes only bias rendering of the EXISTING character; they never replace or
// break identity (CLAUDE.md §7). Distinct Style B vocabulary only.
import type { StyleFragment } from "../types";

export const scenes: StyleFragment[] = [
  {
    id: "b-neon-city",
    label: "Neon city",
    prompt:
      "set against a glowing neon city night with distant signage softly blurred behind the subject",
  },
  {
    id: "b-rain-alley",
    label: "Rain-slick alley",
    prompt:
      "placed in a rain-slick alley with wet reflections and coloured light streaks framing the subject",
  },
  {
    id: "b-holo-void",
    label: "Holographic void",
    prompt:
      "floating in a dark holographic void with faint grid glow behind the subject",
  },
];
