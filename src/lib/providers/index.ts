// Provider registry + per-style routing + fallback (CLAUDE.md §7).
// Each style is bound to ONE tuned provider via its meta.provider. Provider
// selection is an admin/fallback concern, never a per-generation user choice
// (the UI must not expose it). If a style's bound provider fails or is
// unavailable, we fall back to the other registered provider and mark the
// response with which provider was actually used.
import { GeminiProvider } from "./gemini";
import { OpenAIProvider } from "./openai";
import type {
  GeneratedImage,
  ImageProvider,
  ImageProviderGenerateInput,
} from "./types";

const registry: Record<string, ImageProvider> = {
  gemini: new GeminiProvider(),
  openai: new OpenAIProvider(),
};

export function getProvider(id: string): ImageProvider {
  const provider = registry[id];
  if (!provider) {
    throw new Error(`Unknown image provider: ${id}`);
  }
  return provider;
}

export interface GenerateForStyleResult extends GeneratedImage {
  primaryProvider: string; // the provider the style is bound to
  usedProvider: string; // the provider that actually produced the result
  fallbackUsed: boolean;
}

// Runs a style's bound provider, falling back to the other registered provider
// on error (network / 5xx / missing key during a real attempt). The style's
// model is tuned for the primary, so on fallback we drop it and let the fallback
// provider use its own default model — never silently swap quality unnoticed.
export async function generateForStyle(
  primaryProviderId: string,
  model: string | undefined,
  input: ImageProviderGenerateInput,
): Promise<GenerateForStyleResult> {
  const primary = getProvider(primaryProviderId);
  const primaryInput: ImageProviderGenerateInput = {
    ...input,
    options: { ...input.options, model },
  };

  try {
    const res = await primary.generate(primaryInput);
    return {
      ...res,
      primaryProvider: primaryProviderId,
      usedProvider: res.provider,
      fallbackUsed: false,
    };
  } catch (err) {
    const fallbackId = Object.keys(registry).find(
      (id) => id !== primaryProviderId,
    );
    console.warn(
      `[provider-fallback] primary "${primaryProviderId}" failed: ${
        err instanceof Error ? err.message : String(err)
      }. Falling back to "${fallbackId ?? "(none)"}".`,
    );
    if (!fallbackId) throw err;

    const fallbackInput: ImageProviderGenerateInput = {
      ...input,
      options: { ...input.options, model: undefined },
    };
    const res = await getProvider(fallbackId).generate(fallbackInput);
    return {
      ...res,
      primaryProvider: primaryProviderId,
      usedProvider: res.provider,
      fallbackUsed: true,
    };
  }
}

export type { ImageProvider } from "./types";
