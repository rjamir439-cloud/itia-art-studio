// ITIA Style A — scene / subject fragments (SEALED, namespaced "a-*").
// Scenes only bias the rendering of the EXISTING character/background; they must
// never replace or break identity (CLAUDE.md §7 The two features).
import type { StyleFragment } from "../types";

export const scenes: StyleFragment[] = [
  {
    id: "a-studio-backdrop",
    label: "Studio backdrop",
    prompt:
      "set against a clean graduated studio backdrop that keeps focus on the subject",
  },
  {
    id: "a-golden-interior",
    label: "Golden interior",
    prompt:
      "placed in a warm, softly-lit interior with gentle ambient depth behind the subject",
  },
  {
    id: "a-twilight-skyline",
    label: "Twilight skyline",
    prompt:
      "framed against a distant twilight skyline rendered in soft, unobtrusive bokeh",
  },
];
