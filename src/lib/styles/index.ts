// Style registry: styleId → sealed pack (CLAUDE.md §7 Style packs).
// buildPrompt() loads exactly ONE pack; vocabulary never crosses styles.
import { anchor as aAnchor } from "./itia-style-a/anchor";
import { effects as aEffects } from "./itia-style-a/effects";
import { emotions as aEmotions } from "./itia-style-a/emotions";
import { guards as aGuards } from "./itia-style-a/guards";
import { meta as aMeta } from "./itia-style-a/meta";
import { scenes as aScenes } from "./itia-style-a/scenes";
import { anchor as bAnchor } from "./itia-style-b/anchor";
import { effects as bEffects } from "./itia-style-b/effects";
import { emotions as bEmotions } from "./itia-style-b/emotions";
import { guards as bGuards } from "./itia-style-b/guards";
import { meta as bMeta } from "./itia-style-b/meta";
import { scenes as bScenes } from "./itia-style-b/scenes";
import type { StyleFragment, StyleMeta, StylePack } from "./types";

const itiaStyleA: StylePack = {
  meta: aMeta,
  anchor: aAnchor,
  emotions: aEmotions,
  scenes: aScenes,
  effects: aEffects,
  guards: aGuards,
};

const itiaStyleB: StylePack = {
  meta: bMeta,
  anchor: bAnchor,
  emotions: bEmotions,
  scenes: bScenes,
  effects: bEffects,
  guards: bGuards,
};

const registry: Record<string, StylePack> = {
  [itiaStyleA.meta.id]: itiaStyleA,
  [itiaStyleB.meta.id]: itiaStyleB,
};

export function getStylePack(styleId: string): StylePack {
  const pack = registry[styleId];
  if (!pack) {
    throw new Error(`Unknown styleId: ${styleId}`);
  }
  return pack;
}

// Whether a client-supplied styleId refers to a real style (existence only).
// Effective enabled/disabled is resolved against the DB overrides separately
// (db/settings). Used to validate untrusted input server-side (CLAUDE.md §4).
export function isValidStyleId(styleId: string): boolean {
  return !!registry[styleId];
}

// All style metas from code, regardless of enabled state — the admin panel needs
// disabled styles too. Effective enabled/order/provider come from DB overrides.
export function listAllStyleMetas(): StyleMeta[] {
  return Object.values(registry).map((p) => p.meta);
}

// Public chip metadata for the client UI: id + label ONLY. The prompt fragments
// themselves stay server-side and are never sent to the browser (CLAUDE.md §7).
export interface StyleChip {
  id: string;
  label: string;
}

export interface StyleChips {
  styleId: string;
  displayName: string;
  emotions: StyleChip[];
  scenes: StyleChip[];
  effects: StyleChip[];
}

export function getStyleChips(styleId: string): StyleChips {
  const pack = getStylePack(styleId);
  const toChip = (f: StyleFragment): StyleChip => ({ id: f.id, label: f.label });
  return {
    styleId,
    displayName: pack.meta.displayName,
    emotions: pack.emotions.map(toChip),
    scenes: pack.scenes.map(toChip),
    effects: pack.effects.map(toChip),
  };
}

export type { StylePack } from "./types";
