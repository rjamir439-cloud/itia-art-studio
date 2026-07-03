// Style-pack types (CLAUDE.md §7 Style packs).
// Each pack is fully self-contained, sealed and namespaced: its vocabulary never
// crosses into another pack. buildPrompt() loads exactly one pack.

// A curated prompt fragment selectable as a chip (emotion / scene / effect).
export interface StyleFragment {
  id: string; // namespaced within the pack, e.g. "a-joyful"
  label: string; // UI label (rendered dynamically from the active pack)
  prompt: string; // the curated prompt text injected into the build
}

export interface StyleMeta {
  id: string; // styleId, e.g. "itia-style-a"
  displayName: string;
  thumbnail?: string;
  provider: string; // default provider id, e.g. "gemini"
  model: string; // default model bound to this style
  enabled: boolean; // admin toggle (DB-overridable later)
  order: number; // display order
}

export interface StylePack {
  meta: StyleMeta;
  // The style anchor — the sealed description of this style's look. Always present.
  anchor: string;
  emotions: StyleFragment[];
  scenes: StyleFragment[];
  effects: StyleFragment[];
  // Negative-prompt fragments that prevent drift into another style.
  guards: string[];
}
