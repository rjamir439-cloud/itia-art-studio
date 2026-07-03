// ITIA Style B — emotion fragments (SEALED, namespaced "b-*").
// A different emotion set from Style A, each phrased in Style B's neon-noir voice.
// No fragment is shared with another pack (CLAUDE.md §4.3, §7).
import type { StyleFragment } from "../types";

export const emotions: StyleFragment[] = [
  {
    id: "b-euphoric",
    label: "Euphoric",
    prompt:
      "a euphoric, electrified expression lit by glowing neon, eyes catching bright reflections",
  },
  {
    id: "b-brooding",
    label: "Brooding",
    prompt:
      "a brooding, shadow-cut expression with intense eyes half-lit by cold neon",
  },
  {
    id: "b-defiant",
    label: "Defiant",
    prompt:
      "a defiant, high-voltage expression with a sharp, rebellious stare under harsh rim light",
  },
  {
    id: "b-hypnotic",
    label: "Hypnotic",
    prompt:
      "a hypnotic, dreamlike expression bathed in saturated nocturnal glow",
  },
  {
    id: "b-restless",
    label: "Restless",
    prompt:
      "a restless, wired expression with edgy energy and flickering neon highlights",
  },
];
