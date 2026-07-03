// Gemini (Nano Banana) adapter — instruction-based image-to-image (CLAUDE.md §7, §9).
// Seeded from /reference: SDK is @google/genai; the reference image is passed as
// an inlineData part { data: base64, mimeType } alongside a { text } prompt part.
// We use the image-capable model (Nano Banana = gemini-2.5-flash-image), which
// edits the input image while preserving identity — no numeric strength knob.
//
// DRY-RUN: when GEMINI_API_KEY is absent (or options.dryRun is true) NO external
// call is made; we return the exact request that WOULD be sent. When the key
// arrives, only the single real-call branch below activates — nothing else on the
// path changes.
import { GoogleGenAI } from "@google/genai";

import type {
  GeneratedImage,
  ImageProvider,
  ImageProviderGenerateInput,
} from "./types";

// Nano Banana 2 — Gemini's current Flash image-to-image model.
// Fallback only; the model normally comes from the style's meta.ts.
export const GEMINI_DEFAULT_MODEL = "gemini-3.1-flash-image";

export class GeminiProvider implements ImageProvider {
  readonly id = "gemini";

  async generate({
    referenceImage,
    prompt,
    options,
  }: ImageProviderGenerateInput): Promise<GeneratedImage> {
    const model = options?.model ?? GEMINI_DEFAULT_MODEL;
    const apiKey = process.env.GEMINI_API_KEY;
    const dryRun = options?.dryRun ?? !apiKey;

    // The request structure sent to ai.models.generateContent (same shape for
    // real and dry-run; the reference image is the first part, prompt second).
    const contents = {
      parts: [
        {
          inlineData: {
            data: referenceImage.base64,
            mimeType: referenceImage.mimeType,
          },
        },
        { text: prompt },
      ],
    };

    if (dryRun) {
      return {
        imageDataUrl: null,
        provider: this.id,
        model,
        dryRun: true,
        // Sanitized: never echo the raw image bytes back.
        request: {
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: referenceImage.mimeType,
                  data: `<base64 omitted, ${referenceImage.base64.length} chars>`,
                },
              },
              { text: prompt },
            ],
          },
        },
      };
    }

    // ---- Real call (only reached once GEMINI_API_KEY is set) ----
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({ model, contents });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.data);
    if (!imagePart?.inlineData?.data) {
      throw new Error("Gemini returned no image data");
    }
    const outMime = imagePart.inlineData.mimeType ?? "image/png";

    return {
      imageDataUrl: `data:${outMime};base64,${imagePart.inlineData.data}`,
      provider: this.id,
      model,
      dryRun: false,
    };
  }
}
