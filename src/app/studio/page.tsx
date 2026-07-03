// Main studio page — server-gated (CLAUDE.md §4.2, §6, §7).
// The wallet connect + sign-in now live INSIDE this page (no separate landing).
// The three access states are decided HERE on the server from the SIWE session +
// on-chain ownership (never the client), then handed to the client shell:
//   anon   — no valid session
//   denied — signed in but not a holder
//   holder — signed in and holds the NFT
import { StudioApp } from "@/components/StudioApp";
import { getSession } from "@/lib/auth/session";
import { getEnabledStyles } from "@/lib/db/settings";
import { checkOwnership } from "@/lib/gating/check-ownership";
import { getStyleChips } from "@/lib/styles";

// Session + on-chain check must run per request (also re-runs on router.refresh()).
export const dynamic = "force-dynamic";

export default async function StudioPage() {
  const session = await getSession();
  const address = session.siwe?.address ?? null;

  let state: "anon" | "denied" | "holder" = "anon";
  if (address) {
    const allowed = await checkOwnership(address);
    state = allowed ? "holder" : "denied";
  }

  // Enabled styles only (admin can disable via DB), with chips (id + label only) —
  // prompts stay server-side. Style labels are non-sensitive, fine to send.
  const styles = (await getEnabledStyles()).map((s) => ({
    id: s.id,
    displayName: s.displayName,
    thumbnail: s.thumbnail,
    chips: getStyleChips(s.id),
  }));

  return (
    <main className="page">
      <StudioApp state={state} address={address} styles={styles} />
    </main>
  );
}
