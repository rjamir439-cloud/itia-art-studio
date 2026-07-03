// Provider-agnostic image generation contract (CLAUDE.md §7 Image generation).
// Every provider (Gemini now; OpenAI in step 6) implements ImageProvider.
// Neither provider has a numeric strength knob — the faithful-vs-surprise
// difference is carried entirely by the prompt wording (CLAUDE.md §7).

export type GenerationMode = "faithful" | "surprise";

// The reference NFT image, always passed as image-to-image input.
export interface ReferenceImage {
  base64: string; // raw base64 (no "data:" prefix)
  mimeType: string; // e.g. "image/png"
}

export interface GenerateOptions {
  model?: string; // overrides the provider default (usually from style meta)
  aspectRatio?: string; // e.g. "1:1"
  // When true (or when no API key is configured) the provider performs NO
  // external call and instead returns the exact request it WOULD send.
  dryRun?: boolean;
}

export interface ImageProviderGenerateInput {
  referenceImage: ReferenceImage;
  prompt: string;
  options?: GenerateOptions;
}

export interface GeneratedImage {
  // data URL of the produced image, or null in dry-run.
  imageDataUrl: string | null;
  provider: string;
  model: string;
  dryRun: boolean;
  // In dry-run, a sanitized view of the request structure (no raw image bytes).
  request?: unknown;
}

export interface ImageProvider {
  readonly id: string;
  generate(input: ImageProviderGenerateInput): Promise<GeneratedImage>;
}
