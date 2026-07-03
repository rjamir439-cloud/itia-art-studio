// Admin dashboard — wallet-allowlist protected (CLAUDE.md §6, §7 Admin panel).
// SECURITY: gating is enforced HERE on the server. We read the authenticated
// address from the SIWE session (never the client) and require it to be in the
// ADMIN_WALLETS allowlist. The api/admin/* routes re-check the same way.
import { redirect } from "next/navigation";

import { AdminPanel } from "@/components/AdminPanel";
import { getAdminAddress } from "@/lib/admin/allowlist";
import { getSession } from "@/lib/auth/session";

// Session-dependent — must run per request.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();

  // Not signed in → back to landing / connect.
  if (!session.siwe?.address) {
    redirect("/");
  }

  // Signed in but not an allowlisted admin → access closed (server-side).
  const admin = await getAdminAddress();
  if (!admin) {
    return (
      <main className="page">
        <div className="topbar">
          <span className="brand">ITIA</span>
        </div>
        <div className="card card-denied">
          <h2 style={{ fontSize: "1.15rem", marginBottom: "0.4rem" }}>Access closed</h2>
          <p className="sub" style={{ marginBottom: "1.1rem" }}>
            This area is for ITIA admins only. The connected wallet (
            <code>{session.siwe.address}</code>) is not on the admin allowlist.
          </p>
          <a href="/" className="btn">← Back</a>
        </div>
      </main>
    );
  }

  return (
    <main className="page page-wide">
      <div className="topbar">
        <span className="brand">ITIA</span>
        <span className="pill">
          <span className="dot" />
          <code>admin · {admin.slice(0, 6)}…{admin.slice(-4)}</code>
        </span>
      </div>

      <header className="hero" style={{ paddingBottom: "1.75rem", marginBottom: "2rem" }}>
        <p className="hero-eyebrow">Control room</p>
        <h1 className="hero-title">
          <span className="hero-word">Admin</span>
        </h1>
        <p className="hero-sub">
          Usage &amp; spend, cost caps, gating, and style controls — all live.
        </p>
      </header>

      <AdminPanel />
    </main>
  );
}
