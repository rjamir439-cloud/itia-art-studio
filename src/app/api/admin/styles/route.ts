// Admin style management — enable/disable, reorder, set provider (CLAUDE.md §7).
// Admin-only via wallet allowlist + SIWE session. The prompt dictionaries stay in
// code; only these toggle/order/provider overrides are persisted in the DB.
import { NextResponse } from "next/server";

import { getAdminAddress } from "@/lib/admin/allowlist";
import { getEffectiveStyles, updateStyleSetting } from "@/lib/db/settings";

export async function GET() {
  const admin = await getAdminAddress();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ styles: await getEffectiveStyles() });
}

export async function POST(req: Request) {
  const admin = await getAdminAddress();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    styleId?: string;
    enabled?: boolean;
    order?: number;
    provider?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.styleId) {
    return NextResponse.json({ error: "Missing styleId" }, { status: 400 });
  }

  try {
    await updateStyleSetting(body.styleId, {
      enabled: body.enabled,
      order: body.order,
      provider: body.provider,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 },
    );
  }

  return NextResponse.json({ styles: await getEffectiveStyles() });
}
