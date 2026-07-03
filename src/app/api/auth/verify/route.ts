// SIWE verify → session (CLAUDE.md §3 Auth, §7 Token-gating).
// Verifies the signed message against the session nonce; on success records the
// authenticated address in the session. No NFT ownership check here — that is step 3.
import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { verifySiweMessage } from "@/lib/auth/siwe";

export async function POST(req: Request) {
  const session = await getSession();

  let body: { message?: string; signature?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { message, signature } = body;
  if (!message || !signature) {
    return NextResponse.json(
      { error: "Missing message or signature" },
      { status: 400 },
    );
  }

  if (!session.nonce) {
    return NextResponse.json(
      { error: "No nonce in session — request a nonce first" },
      { status: 422 },
    );
  }

  const result = await verifySiweMessage({
    message,
    signature,
    nonce: session.nonce,
  });

  if (!result.success || !result.address || !result.chainId) {
    return NextResponse.json(
      { error: result.error ?? "Verification failed" },
      { status: 401 },
    );
  }

  // Authenticated. Persist the address and consume the nonce.
  session.siwe = { address: result.address, chainId: result.chainId };
  session.nonce = undefined;
  await session.save();

  return NextResponse.json({ ok: true, address: result.address });
}
