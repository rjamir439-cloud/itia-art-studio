"use client";

// Client-only boundary for the wallet stack (CLAUDE.md §3, §6).
// The wagmi/RainbowKit tree is dynamically imported with ssr:false so that
// getDefaultConfig is never evaluated in the Next server bundle (which crashes
// the webpack-bundled output during page-data collection).
//
// IMPORTANT: this boundary wraps the WHOLE app, so it MUST provide a meaningful
// `loading` fallback — otherwise, until the web3 chunk mounts on the client, every
// page renders as a blank white screen (the BAILOUT_TO_CLIENT_SIDE_RENDERING /
// empty-Suspense symptom). With the fallback, the server emits a visible shell and
// the real tree swaps in once mounted.
import dynamic from "next/dynamic";

function LoadingShell() {
  return (
    <div
      style={{
        minHeight: "70vh",
        display: "grid",
        placeItems: "center",
        gap: "0.9rem",
        color: "var(--muted, #9090a4)",
        fontFamily: "var(--font-space), system-ui, sans-serif",
      }}
    >
      <span className="spinner" aria-hidden />
      <span style={{ fontSize: "0.85rem", letterSpacing: "0.04em" }}>
        Loading studio…
      </span>
    </div>
  );
}

const Web3Providers = dynamic(
  () => import("./web3-providers").then((m) => m.Web3Providers),
  { ssr: false, loading: () => <LoadingShell /> },
);

export function Providers({ children }: { children: React.ReactNode }) {
  return <Web3Providers>{children}</Web3Providers>;
}
