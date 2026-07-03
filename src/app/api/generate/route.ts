// Image generation — gated (CLAUDE.md §4, §7).
// SECURITY: this is a standalone API endpoint and may be called directly. It must
// NOT assume the caller is a holder just because they reached /studio. It re-checks
// the SIWE session AND on-chain ownership server-side on every call (CLAUDE.md §4.2).
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { checkBudget, estimateCost } from "@/lib/cost/budget";
import { checkRateLimit } from "@/lib/cost/rate-limit";
import { logUsage } from "@/lib/db/usage-log";
import { checkOwnership } from "@/lib/gating/check-ownership";
import {
  buildPrompt,
  type BuildMode,
  type PromptSelections,
} from "@/lib/prompt/build-prompt";
import { getEffectiveProvider, isStyleEnabled } from "@/lib/db/settings";
import { generateForStyle } from "@/lib/providers";
import { getStylePack, isValidStyleId } from "@/lib/styles";

const VALID_MODES: BuildMode[] = ["faithful", "surprise", "emotion"];

// Parse a "data:<mime>;base64,<data>" URL into { base64, mimeType } (CLAUDE.md §9).
function parseDataUrl(
  dataUrl: string,
): { base64: string; mimeType: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

export async function POST(req: Request) {
  // 1) Auth: must have a valid SIWE session.
  const session = await getSession();
  const address = session.siwe?.address;
  if (!address) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2) Gating: re-check on-chain ownership (never trust the client / the route).
  const allowed = await checkOwnership(address);
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden — not a holder" }, { status: 403 });
  }

  // Cost gates run BEFORE any expensive provider work, in this exact order:
  // ownership (above) → rate-limit → budget. Rejected requests are NOT logged or
  // counted. Both gates key off the SIWE-session address, never client input.

  // 2a) Per-wallet rate limit.
  const rate = await checkRateLimit(address);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Daily limit reached (${rate.used}/${rate.limit}). Please try again later.`,
      },
      { status: 429 },
    );
  }

  // 2b) Global budget cap.
  const budget = await checkBudget();
  if (!budget.allowed) {
    return NextResponse.json(
      {
        error:
          "The studio has reached its current generation budget. Please try again later.",
      },
      { status: 503 },
    );
  }

  // 3) Input.
  let body: {
    referenceImage?: string;
    styleId?: string;
    mode?: BuildMode;
    selections?: PromptSelections;
    aspectRatio?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { referenceImage, styleId, mode, selections, aspectRatio } = body;
  if (!referenceImage || !styleId || !mode) {
    return NextResponse.json(
      { error: "Missing referenceImage, styleId, or mode" },
      { status: 400 },
    );
  }
  if (!VALID_MODES.includes(mode)) {
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  }
  // Never trust the client's styleId — it must be a real style...
  if (!isValidStyleId(styleId)) {
    return NextResponse.json({ error: "Invalid styleId" }, { status: 400 });
  }
  // ...and it must be currently enabled (admin can disable styles server-side).
  if (!(await isStyleEnabled(styleId))) {
    return NextResponse.json({ error: "Style is not available" }, { status: 403 });
  }

  const parsed = parseDataUrl(referenceImage);
  if (!parsed) {
    return NextResponse.json(
      { error: "referenceImage must be a base64 data URL" },
      { status: 400 },
    );
  }

  // 4) Build the hidden prompt for exactly one sealed style pack.
  let pack;
  try {
    pack = getStylePack(styleId);
  } catch {
    return NextResponse.json({ error: "Unknown styleId" }, { status: 400 });
  }

  // buildPrompt validates selections against the pack (emotion required for the
  // emotion mode; unknown chip ids rejected) and throws on bad input.
  let built;
  try {
    built = buildPrompt(styleId, mode, selections);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid selections" },
      { status: 400 },
    );
  }

  // 5) Generate via the provider bound to this style, with automatic fallback to
  // the other provider on failure (dry-run if no API key). The result records
  // which provider actually produced it (usedProvider / fallbackUsed).
  // Effective provider may be admin-overridden; the style's model is tuned for
  // its code-default provider, so only pass the model when they still match.
  const effectiveProvider = await getEffectiveProvider(styleId);
  const effectiveModel =
    effectiveProvider === pack.meta.provider ? pack.meta.model : undefined;

  let result;
  try {
    result = await generateForStyle(effectiveProvider, effectiveModel, {
      referenceImage: { base64: parsed.base64, mimeType: parsed.mimeType },
      prompt: built.prompt,
      options: { aspectRatio },
    });
  } catch (err) {
    // The attempt passed all gates and consumed a provider call — log the failure
    // for accounting, then surface the error.
    await logUsage({
      walletAddress: address,
      styleId,
      mode,
      provider: effectiveProvider,
      success: false,
      estimatedCost: estimateCost(effectiveProvider),
    });
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Generation failed",
      },
      { status: 502 },
    );
  }

  // 6) Log the successful generation (seeds Phase 2 points; feeds rate-limit/budget).
  await logUsage({
    walletAddress: address,
    styleId,
    mode,
    provider: result.usedProvider,
    success: true,
    estimatedCost: estimateCost(result.usedProvider),
  });

  // SECURITY (CLAUDE.md §7, §11): the assembled prompt is the sealed, proprietary
  // style dictionary and must NEVER reach the client on a real generation. Expose
  // prompt/injected ONLY in dry-run (for local validation); omit them otherwise.
  return NextResponse.json({
    styleId,
    mode,
    ...(result.dryRun
      ? { prompt: built.prompt, injected: built.injected }
      : {}),
    result,
  });
}
