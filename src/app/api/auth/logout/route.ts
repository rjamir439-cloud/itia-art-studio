// Logout — destroys the SIWE session cookie (CLAUDE.md §3 Auth, §6).
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";

export async function POST() {
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ ok: true });
}
