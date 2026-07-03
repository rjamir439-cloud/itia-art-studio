// Landing — a short intro that links into the studio. Wallet connect + sign-in
// now live inside /studio itself (one unified experience), so this page is just
// an entry point (CLAUDE.md §5, §6).
export default function HomePage() {
  return (
    <main className="page" style={{ paddingTop: "6rem" }}>
      <div className="topbar">
        <span className="brand">ITIA</span>
      </div>

      <header className="hero">
        <p className="hero-eyebrow">Holders-only · Art Studio</p>
        <h1 className="hero-title">
          <span className="hero-kicker">Reimagine your ITIA,</span>
          <span className="hero-word">in your style.</span>
        </h1>
        <p className="hero-sub">
          Connect your wallet and generate professional, cinematic ITIA-style art
          from your NFT — its identity preserved.
        </p>
      </header>

      <a href="/studio" className="btn btn-primary btn-lg" style={{ display: "inline-block" }}>
        Enter Studio →
      </a>
    </main>
  );
}
