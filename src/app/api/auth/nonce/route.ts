// SIWE nonce endpoint (CLAUDE.md §3 Auth, §7 Token-gating).
// Issues a fresh nonce and stores it in the encrypted session cookie.
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { createNonce } from "@/lib/auth/siwe";

export async function GET() {
  const session = await getSession();
  const nonce = createNonce();
  session.nonce = nonce;
  await session.save();
  return NextResponse.json({ nonce });
}
