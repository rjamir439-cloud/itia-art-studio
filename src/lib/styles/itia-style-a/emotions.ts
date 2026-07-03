// ITIA Style A — emotion fragments (SEALED, namespaced "a-*").
// Each maps a chip to a curated fragment that colours mood/expression WITHOUT
// altering the character's identity (CLAUDE.md §7 The two features).
import type { StyleFragment } from "../types";

export const emotions: StyleFragment[] = [
  {
    id: "a-joyful",
    label: "Joyful",
    prompt:
      "a bright, genuine joyful expression with lifted features and warm, lively eyes",
  },
  {
    id: "a-serene",
    label: "Serene",
    prompt:
      "a calm, serene expression with relaxed features and a soft, composed gaze",
  },
  {
    id: "a-fierce",
    label: "Fierce",
    prompt:
      "a fierce, determined expression with intense focus and a strong, steady stare",
  },
  {
    id: "a-melancholic",
    label: "Melancholic",
    prompt:
      "a quiet, melancholic expression with a wistful, introspective gaze",
  },
  {
    id: "a-triumphant",
    label: "Triumphant",
    prompt:
      "a proud, triumphant expression radiating confidence and quiet power",
  },
];
