// buildPrompt(styleId, mode, selections) — the single prompt engine for both
// features (CLAUDE.md §7 The two features). Loads exactly ONE sealed pack.
// These prompts are internal/hidden: the user never sees or types them — they
// only supply an image and pick a mode / chips.
//
// Neither provider has a strength knob, so the difference is pure wording:
//   - faithful: fixed conservative instruction (preserve composition, pose,
//     identity; only elevate rendering/lighting/finish).
//   - surprise: server randomly samples one emotion + one effect from the SAME
//     pack and injects them, keeping identity and silhouette intact.
//   - emotion: the Emotion Generator — uses the user's chip selections (emotion
//     required; scene/subject + effects optional) pulled from the SAME pack.
import { getStylePack } from "@/lib/styles";
import type { StyleFragment } from "@/lib/styles/types";

export type BuildMode = "faithful" | "surprise" | "emotion";

export interface PromptSelections {
  emotionId?: string; // required for "emotion" mode
  sceneId?: string; // optional (scene / subject)
  effectIds?: string[]; // optional, multiple
}

export interface BuiltPrompt {
  styleId: string;
  mode: BuildMode;
  prompt: string;
  // What was injected (for logging/debug; never shown to the user).
  injected?: {
    emotion?: string;
    scene?: string;
    effect?: string; // surprise mode (single sampled effect)
    effects?: string[]; // emotion mode (selected effects)
  };
}

const FAITHFUL_INSTRUCTION =
  "Faithful mode: preserve the original composition, pose, framing and the " +
  "character's exact identity and silhouette. Do not invent new elements. " +
  "Only elevate the rendering — improve lighting, finish, depth and material " +
  "quality so it reads as a professional, gallery-grade version of the same image.";

const SURPRISE_INSTRUCTION =
  "Surprise mode: keep the character's identity, face and silhouette unchanged, " +
  "but give the piece a fresh interpretation — new mood, lighting and colour " +
  "treatment as described below. The same character, reimagined.";

const EMOTION_INSTRUCTION =
  "Emotion Generator: keep the character's identity, face and silhouette exactly " +
  "as in the source image. Apply the selected expression and styling below. Any " +
  "scene or subject only biases how the EXISTING character is rendered — it must " +
  "never replace, swap or alter the character's identity.";

function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function findById(
  pool: StyleFragment[],
  id: string,
  kind: string,
): StyleFragment {
  const found = pool.find((f) => f.id === id);
  if (!found) throw new Error(`Unknown ${kind}: ${id}`);
  return found;
}

function assemble(parts: (string | undefined)[], guards: string[]): string {
  const body = parts.filter(Boolean).join(" ");
  const avoid = guards.length ? ` Avoid: ${guards.join("; ")}.` : "";
  return `${body}${avoid}`;
}

export function buildPrompt(
  styleId: string,
  mode: BuildMode,
  selections?: PromptSelections,
): BuiltPrompt {
  const pack = getStylePack(styleId);

  if (mode === "faithful") {
    return {
      styleId,
      mode,
      prompt: assemble([pack.anchor, FAITHFUL_INSTRUCTION], pack.guards),
    };
  }

  if (mode === "surprise") {
    const emotion = pickRandom(pack.emotions);
    const effect = pickRandom(pack.effects);
    const injectedText = [
      emotion ? `Expression: ${emotion.prompt}.` : undefined,
      effect ? `Lighting/finish: ${effect.prompt}.` : undefined,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      styleId,
      mode,
      prompt: assemble(
        [pack.anchor, SURPRISE_INSTRUCTION, injectedText],
        pack.guards,
      ),
      injected: { emotion: emotion?.label, effect: effect?.label },
    };
  }

  // ---- emotion (Emotion Generator) ----
  if (!selections?.emotionId) {
    throw new Error("emotion selection is required for emotion mode");
  }
  const emotion = findById(pack.emotions, selections.emotionId, "emotionId");
  const scene = selections.sceneId
    ? findById(pack.scenes, selections.sceneId, "sceneId")
    : undefined;
  const effects = (selections.effectIds ?? []).map((id) =>
    findById(pack.effects, id, "effectId"),
  );

  const injectedText = [
    `Expression: ${emotion.prompt}.`,
    scene ? `Scene/subject: ${scene.prompt}.` : undefined,
    effects.length
      ? `Lighting/finish: ${effects.map((e) => e.prompt).join("; ")}.`
      : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    styleId,
    mode,
    prompt: assemble(
      [pack.anchor, EMOTION_INSTRUCTION, injectedText],
      pack.guards,
    ),
    injected: {
      emotion: emotion.label,
      scene: scene?.label,
      effects: effects.map((e) => e.label),
    },
  };
}
