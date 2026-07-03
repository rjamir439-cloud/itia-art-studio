"use client";

// Studio shell — visual layer over the same structure & states (design step 2).
// Wallet connect + SIWE live INSIDE the studio. The three states are decided
// SERVER-SIDE (passed in as `state`); the client cannot reach "holder" by
// tampering, and the generate API re-checks ownership on every call.
//   A "anon"   — not signed in: studio shown but disabled + inline connect card.
//   B "denied" — signed in, not a holder: clear locked card, generation disabled.
//   C "holder" — full studio enabled, compact account pill in the top bar.
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useRouter } from "next/navigation";
import { SiweMessage } from "siwe";
import { useState } from "react";
import { useAccount, useSignMessage } from "wagmi";

import { StudioGenerator } from "./StudioGenerator";

interface Chip {
  id: string;
  label: string;
}
interface StyleOption {
  id: string;
  displayName: string;
  thumbnail?: string;
  chips: { emotions: Chip[]; scenes: Chip[]; effects: Chip[] };
}

type State = "anon" | "denied" | "holder";

function shortAddr(a: string) {
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

export function StudioApp({
  state,
  address,
  styles,
}: {
  state: State;
  address: string | null;
  styles: StyleOption[];
}) {
  const router = useRouter();
  const { address: connected, chainId, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Re-run the server component (recomputes the state + on-chain ownership).
  const refresh = () => router.refresh();

  async function signIn() {
    if (!connected || !chainId) return;
    setSigning(true);
    setError(null);
    try {
      const nonceRes = await fetch("/api/auth/nonce");
      if (!nonceRes.ok) throw new Error("Could not get a nonce");
      const { nonce } = await nonceRes.json();

      const message = new SiweMessage({
        domain: window.location.host,
        address: connected,
        statement: "Sign in to ITIA Art Studio.",
        uri: window.location.origin,
        version: "1",
        chainId,
        nonce,
      }).prepareMessage();

      const signature = await signMessageAsync({ message });

      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, signature }),
      });
      if (!verifyRes.ok) {
        const d = await verifyRes.json().catch(() => ({}));
        throw new Error(d.error ?? "Verification failed");
      }
      refresh(); // server now sees the session → re-renders state B or C
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setSigning(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    refresh();
  }

  const enabled = state === "holder";

  return (
    <>
      {/* Top bar — brand left, compact account pill right (holder only) */}
      <div className="topbar">
        <span className="brand">ITIA</span>
        {state === "holder" && address && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="pill">
              <span className="dot" />
              <code>{shortAddr(address)}</code>
            </span>
            <button onClick={signOut} className="btn btn-ghost">
              Sign out
            </button>
          </span>
        )}
      </div>

      {/* Welcome / hero */}
      <header className="hero">
        <p className="hero-eyebrow">ITIA · Art Studio</p>
        <h1 className="hero-title">
          <span className="hero-kicker">Welcome to</span>
          <span className="hero-word">the Studio</span>
        </h1>
        <p className="hero-sub">
          Upload your ITIA NFT, choose a style, and pick an emotion to generate
          professional art that keeps your character intact — or just hit{" "}
          <b>Surprise Me</b>.
        </p>
      </header>

      {/* State A — connect & sign in (the gateway) */}
      {state === "anon" && (
        <div className="card card-accent fade-in" style={{ marginBottom: "1.75rem" }}>
          <h2 style={{ fontSize: "1.15rem", marginBottom: "0.4rem" }}>
            Connect &amp; sign in
          </h2>
          <p className="sub" style={{ marginBottom: "1.1rem" }}>
            ITIA Art Studio is holders-only. Connect your wallet and sign in to
            unlock creation — all on this page.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
            <ConnectButton />
            {isConnected && (
              <button
                onClick={signIn}
                disabled={signing}
                className={`btn btn-primary${signing ? " is-loading" : ""}`}
              >
                Sign in with Ethereum
              </button>
            )}
          </div>
          {error && <p className="notice notice-error" style={{ marginTop: "0.75rem" }}>{error}</p>}
        </div>
      )}

      {/* State B — denied (signed in, not a holder) */}
      {state === "denied" && (
        <div className="card card-denied fade-in" style={{ marginBottom: "1.75rem" }}>
          <h2 style={{ fontSize: "1.15rem", marginBottom: "0.4rem" }}>
            Creation locked
          </h2>
          <p className="sub" style={{ marginBottom: "1.1rem" }}>
            The connected wallet (<code>{address ? shortAddr(address) : "—"}</code>)
            doesn&apos;t currently hold an ITIA NFT. Switch to a holder wallet, or
            re-check if you just acquired one.
          </p>
          <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
            <ConnectButton />
            <button onClick={refresh} className="btn">Re-check access</button>
            <button onClick={signOut} className="btn btn-ghost">Sign out</button>
          </div>
          {error && <p className="notice notice-error" style={{ marginTop: "0.75rem" }}>{error}</p>}
        </div>
      )}

      {/* Studio body — disabled, grayscaled preview unless holder */}
      <div className="studio-body" data-enabled={enabled} aria-disabled={!enabled}>
        <StudioGenerator styles={styles} enabled={enabled} onAccessRevoked={refresh} />
      </div>
    </>
  );
}
