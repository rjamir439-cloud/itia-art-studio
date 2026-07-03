// Server-side balanceOf ownership check (CLAUDE.md §4.2, §7 Token-gating).
// CRITICAL: the address comes ONLY from the SIWE session — never from the
// request body/query. No valid session → 401. Returns { allowed: boolean }.
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { checkOwnership } from "@/lib/gating/check-ownership";

export async function GET() {
  const session = await getSession();

  const address = session.siwe?.address;
  if (!address) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowed = await checkOwnership(address);
  return NextResponse.json({ allowed });
}
