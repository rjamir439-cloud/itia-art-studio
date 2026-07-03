// ITIA Style A — guards / negative prompts (SEALED).
// These keep the output inside Style A and prevent drift into any other style,
// and protect the character's identity (CLAUDE.md §4.3, §7).
export const guards: string[] = [
  "do not change the character's identity, face, or silhouette",
  "do not redraw as a different person or creature",
  "do not add text, watermarks, logos, signatures, or borders",
  "do not switch to a different art style, anime, or photographic render",
  "no extra limbs, distorted anatomy, or duplicated subjects",
  "no busy or cluttered background that competes with the subject",
];
