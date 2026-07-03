// Admin settings — rate-limit cap + budget cap + gating config (CLAUDE.md §7).
// Admin-only via wallet allowlist + SIWE session (read from the session, never
// the client). Reads/writes DB overrides that fall back to the code defaults.
import { NextResponse } from "next/server";

import { getAdminAddress } from "@/lib/admin/allowlist";
import {
  getCapsSettings,
  getGatingSettings,
  updateCapsSettings,
  updateGatingSettings,
} from "@/lib/db/settings";

async function currentSettings() {
  const [caps, gating] = await Promise.all([
    getCapsSettings(),
    getGatingSettings(),
  ]);
  return { ...caps, gating };
}

export async function GET() {
  const admin = await getAdminAddress();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(await currentSettings());
}

export async function POST(req: Request) {
  // SECURITY: gating changes can re-key the whole app — verify the admin from the
  // session BEFORE doing anything (CLAUDE.md §4, step 9.6).
  const admin = await getAdminAddress();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    perWalletPerDay?: number;
    budgetCapUsd?: number;
    gating?: {
      contract?: string;
      allowedIds?: string | string[];
      minBalance?: string | number;
    };
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Gating first — validation throws on bad input → 400, nothing is saved.
  if (body.gating) {
    try {
      await updateGatingSettings(body.gating);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid gating settings" },
        { status: 400 },
      );
    }
  }

  await updateCapsSettings({
    perWalletPerDay: body.perWalletPerDay,
    budgetCapUsd: body.budgetCapUsd,
  });

  return NextResponse.json(await currentSettings());
}
