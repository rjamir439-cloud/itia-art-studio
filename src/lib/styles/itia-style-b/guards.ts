// ITIA Style B — guards / negative prompts (SEALED).
// Keep output inside Style B (neon-noir), prevent drift into any other style
// (including Style A's painterly look), and protect identity (CLAUDE.md §4.3, §7).
export const guards: string[] = [
  "do not change the character's identity, face, or silhouette",
  "do not redraw as a different person or creature",
  "do not add text, watermarks, logos, signatures, or borders",
  "keep the bold neon-noir look — do not flatten into a soft, muted render",
  "do not switch to a natural or photographic look",
  "no extra limbs, distorted anatomy, or duplicated subjects",
  "no washed-out colours or dull, low-contrast lighting",
];
