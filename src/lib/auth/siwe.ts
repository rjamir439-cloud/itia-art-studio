// SIWE helpers — nonce generation + message/signature verification
// (CLAUDE.md §3 Auth, §7 Token-gating). Auth only; NO ownership/gating here (step 3).
import { SiweMessage, generateNonce } from "siwe";

export function createNonce(): string {
  return generateNonce();
}

export interface VerifyResult {
  success: boolean;
  address?: string;
  chainId?: number;
  error?: string;
}

// Verifies a SIWE message + signature against the nonce stored in the session.
// Returns the authenticated address/chainId on success. Does no on-chain calls.
export async function verifySiweMessage(params: {
  message: string;
  signature: string;
  nonce: string;
}): Promise<VerifyResult> {
  try {
    const siwe = new SiweMessage(params.message);
    const result = await siwe.verify({
      signature: params.signature,
      nonce: params.nonce,
    });

    if (!result.success) {
      return { success: false, error: "Signature or nonce verification failed" };
    }

    return {
      success: true,
      address: siwe.address,
      chainId: siwe.chainId,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Verification error",
    };
  }
}
