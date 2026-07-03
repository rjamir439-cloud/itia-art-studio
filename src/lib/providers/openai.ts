// OpenAI (gpt-image-2) adapter — instruction-based image-to-image (CLAUDE.md §7).
// Uses the Images Edits endpoint (reference image + prompt -> image). Like Gemini
// there is NO numeric strength knob; faithful-vs-surprise is carried by the prompt
// wording alone — no provider-specific logic in build-prompt.
//
// DRY-RUN: when OPENAI_API_KEY is absent (or options.dryRun is true) NO external
// call is made; we return the exact request that WOULD be sent. When the key
// arrives, only the single real-call branch below activates.
import type {
  GeneratedImage,
  ImageProvider,
  ImageProviderGenerateInput,
} from "./types";

// gpt-image-2 — OpenAI's current image-to-image model.
export const OPENAI_DEFAULT_MODEL = "gpt-image-2";

const EDITS_ENDPOINT = "https://api.openai.com/v1/images/edits";

// gpt-image supports a fixed set of sizes; map our aspect ratios onto them.
function mapAspectToSize(aspectRatio?: string): string {
  switch (aspectRatio) {
    case "3:4":
    case "9:16":
      return "1024x1536";
    case "4:3":
    case "16:9":
      return "1536x1024";
    case "1:1":
    default:
      return "1024x1024";
  }
}

function filenameFor(mimeType: string): string {
  if (mimeType === "image/jpeg") return "image.jpg";
  if (mimeType === "image/webp") return "image.webp";
  return "image.png";
}

export class OpenAIProvider implements ImageProvider {
  readonly id = "openai";

  async generate({
    referenceImage,
    prompt,
    options,
  }: ImageProviderGenerateInput): Promise<GeneratedImage> {
    const model = options?.model ?? OPENAI_DEFAULT_MODEL;
    const apiKey = process.env.OPENAI_API_KEY;
    const dryRun = options?.dryRun ?? !apiKey;
    const size = mapAspectToSize(options?.aspectRatio);

    if (dryRun) {
      return {
        imageDataUrl: null,
        provider: this.id,
        model,
        dryRun: true,
        // Sanitized: never echo raw image bytes back.
        request: {
          endpoint: `POST ${EDITS_ENDPOINT}`,
          model,
          prompt,
          size,
          n: 1,
          image: {
            mimeType: referenceImage.mimeType,
            data: `<base64 omitted, ${referenceImage.base64.length} chars>`,
          },
        },
      };
    }

    // ---- Real call (only reached once OPENAI_API_KEY is set) ----
    const bytes = Buffer.from(referenceImage.base64, "base64");
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", prompt);
    form.append("size", size);
    form.append("n", "1");
    form.append(
      "image",
      new Blob([bytes], { type: referenceImage.mimeType }),
      filenameFor(referenceImage.mimeType),
    );

    const res = await fetch(EDITS_ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `OpenAI images.edits failed (${res.status}): ${text.slice(0, 200)}`,
      );
    }
    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    if (!b64) {
      throw new Error("OpenAI returned no image data");
    }

    return {
      imageDataUrl: `data:image/png;base64,${b64}`,
      provider: this.id,
      model,
      dryRun: false,
    };
  }
}
