"use client";

// Full studio UI (CLAUDE.md §7). Promptless UX. Flow: upload → choose style →
// (chips appear for THAT style) pick an emotion (or Surprise Me) → generate.
// There is NO prompt textbox and NO provider picker. Chips are rendered DYNAMICALLY
// from the selected style's pack vocabulary. Visual layer only; logic unchanged.
import { useState } from "react";

interface Chip {
  id: string;
  label: string;
}

interface Chips {
  emotions: Chip[];
  scenes: Chip[];
  effects: Chip[];
}

interface StyleOption {
  id: string;
  displayName: string;
  thumbnail?: string;
  chips: Chips;
}

type Mode = "faithful" | "surprise" | "emotion";

interface GenerateResponse {
  styleId: string;
  mode: Mode;
  // Present ONLY in dry-run responses; the server omits these on real generations
  // so the sealed style prompt never reaches the client (CLAUDE.md §7, §11).
  prompt?: string;
  injected?: {
    emotion?: string;
    scene?: string;
    effect?: string;
    effects?: string[];
  };
  result: {
    imageDataUrl: string | null;
    provider: string;
    model: string;
    dryRun: boolean;
    primaryProvider: string;
    usedProvider: string;
    fallbackUsed: boolean;
  };
}

export function StudioGenerator({
  styles,
  enabled,
  onAccessRevoked,
}: {
  styles: StyleOption[];
  enabled: boolean;
  onAccessRevoked?: () => void;
}) {
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<string | null>(null);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [scene, setScene] = useState<string | null>(null);
  const [effects, setEffects] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resp, setResp] = useState<GenerateResponse | null>(null);

  const activeStyle = styles.find((s) => s.id === styleId) ?? null;

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setSourceImage(ev.target?.result as string);
      setResp(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  }

  // Switching style must reset chip selections — chip ids are per-style.
  function chooseStyle(id: string) {
    setStyleId(id);
    setEmotion(null);
    setScene(null);
    setEffects([]);
    setResp(null);
    setError(null);
  }

  function toggleEffect(id: string) {
    setEffects((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function generate(mode: Mode) {
    if (!sourceImage || !styleId || !enabled) return;
    setBusy(true);
    setError(null);
    setResp(null);
    try {
      const selections =
        mode === "emotion"
          ? {
              emotionId: emotion ?? undefined,
              sceneId: scene ?? undefined,
              effectIds: effects,
            }
          : undefined;

      const r = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceImage: sourceImage, styleId, mode, selections }),
      });

      // Ownership is re-checked SERVER-SIDE on every generate (CLAUDE.md §4.2). If
      // the wallet no longer holds the NFT the API returns 403 — move the page back
      // to the "not a holder" state without forcing a reconnect or re-sign-in.
      if (r.status === 403) {
        const data = await r.json().catch(() => ({}));
        setError(
          data.error ?? "This wallet no longer has access — creation is locked.",
        );
        onAccessRevoked?.();
        return;
      }

      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Generation failed");
      setResp(data as GenerateResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  const canEmotion = enabled && !!sourceImage && !!styleId && !!emotion && !busy;
  const canSurprise = enabled && !!sourceImage && !!styleId && !busy;

  return (
    <div className="stack">
      {/* 1 · Upload + preview */}
      <section className="section">
        <p className="label" style={{ marginBottom: "0.8rem" }}>
          1 · Your NFT
        </p>
        <div className="frame">
          {sourceImage ? (
            <>
              <div className="media-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sourceImage} alt="reference" />
              </div>
              <label className="btn">
                Change image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={onFile}
                  style={{ display: "none" }}
                />
              </label>
            </>
          ) : (
            <label className="dropzone">
              <span style={{ fontSize: "1.5rem", opacity: 0.7 }}>⤒</span>
              <span style={{ fontWeight: 600, color: "var(--text)" }}>
                Upload reference image
              </span>
              <span className="faint" style={{ fontSize: "0.72rem", letterSpacing: "0.1em" }}>
                PNG · JPG · WEBP
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onFile}
                style={{ display: "none" }}
              />
            </label>
          )}
        </div>
      </section>

      {/* 2 · Style selector (after upload) */}
      {sourceImage && (
        <section className="section fade-in">
          <p className="label" style={{ marginBottom: "0.8rem" }}>
            2 · Choose a style
          </p>
          <div className="style-grid">
            {styles.map((s) => (
              <button
                key={s.id}
                onClick={() => chooseStyle(s.id)}
                className="style-card"
                aria-pressed={styleId === s.id}
              >
                <span
                  className="style-thumb"
                  style={
                    s.thumbnail
                      ? { backgroundImage: `url(${s.thumbnail})`, backgroundSize: "cover", backgroundPosition: "center" }
                      : undefined
                  }
                >
                  {!s.thumbnail && <span className="thumb-glyph">✦</span>}
                </span>
                <span className="style-name">{s.displayName}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3 · Emotion Generator + Surprise Me (after a style is chosen) */}
      {activeStyle && (
        <>
          <section className="section fade-in">
            <p className="label" style={{ marginBottom: "0.9rem" }}>
              3 · Emotion Generator
            </p>

            <ChipGroup title="Emotion · required">
              {activeStyle.chips.emotions.map((c) => (
                <ChipButton
                  key={c.id}
                  active={emotion === c.id}
                  onClick={() => setEmotion(emotion === c.id ? null : c.id)}
                >
                  {c.label}
                </ChipButton>
              ))}
            </ChipGroup>

            <ChipGroup title="Scene / Subject · optional">
              {activeStyle.chips.scenes.map((c) => (
                <ChipButton
                  key={c.id}
                  active={scene === c.id}
                  onClick={() => setScene(scene === c.id ? null : c.id)}
                >
                  {c.label}
                </ChipButton>
              ))}
            </ChipGroup>

            <ChipGroup title="Effects · optional">
              {activeStyle.chips.effects.map((c) => (
                <ChipButton
                  key={c.id}
                  active={effects.includes(c.id)}
                  onClick={() => toggleEffect(c.id)}
                >
                  {c.label}
                </ChipButton>
              ))}
            </ChipGroup>

            <button
              onClick={() => generate("emotion")}
              disabled={!canEmotion}
              className={`btn btn-primary btn-lg${busy ? " is-loading" : ""}`}
              style={{ marginTop: "0.4rem" }}
            >
              Generate
            </button>
            {!emotion && (
              <p className="faint" style={{ fontSize: "0.8rem", marginTop: "0.5rem" }}>
                Pick an emotion to enable Generate.
              </p>
            )}
          </section>

          <section className="section">
            <p className="label" style={{ marginBottom: "0.8rem" }}>
              Or · Surprise Me
            </p>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <button onClick={() => generate("faithful")} disabled={!canSurprise} className="btn">
                Faithful
              </button>
              <button onClick={() => generate("surprise")} disabled={!canSurprise} className="btn">
                Surprise
              </button>
            </div>
          </section>
        </>
      )}

      {/* Loading / error / result */}
      {busy && (
        <p className="sub" style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <span className="spinner" /> Generating…
        </p>
      )}
      {error && !busy && <p className="notice notice-error">{error}</p>}

      {resp && !busy && (
        <section className="section fade-in">
          <p className="label" style={{ marginBottom: "0.9rem" }}>
            Result
          </p>
          {resp.result.fallbackUsed && (
            <p className="notice notice-warn" style={{ marginBottom: "0.6rem" }}>
              ⚠ Primary provider ({resp.result.primaryProvider}) was unavailable —
              generated via fallback ({resp.result.usedProvider}).
            </p>
          )}
          {resp.result.imageDataUrl ? (
            <div className="frame">
              <div className="media-frame is-hero">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={resp.result.imageDataUrl} alt="result" />
              </div>
              <button
                onClick={() => downloadImage(resp.result.imageDataUrl!, resp.styleId)}
                className="btn btn-primary"
              >
                ↓ Download
              </button>
            </div>
          ) : (
            <div className="dry">
              <p className="notice notice-warn" style={{ marginBottom: "0.5rem" }}>
                Dry-run — no API key set. No image generated; the prompt that would
                be sent is shown below.
              </p>
              <p className="sub" style={{ fontSize: "0.82rem" }}>
                style: <b>{resp.styleId}</b> · mode: <b>{resp.mode}</b> · provider:{" "}
                {resp.result.usedProvider} · model: {resp.result.model}
                {resp.injected && ` · injected: ${JSON.stringify(resp.injected)}`}
              </p>
              <pre>{resp.prompt}</pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// Client-side download of the generated image (the data URL from the response).
// No persistent storage / gallery — that is Phase 2.
function downloadImage(dataUrl: string, styleId: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `itia-${styleId}-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function ChipGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: "1.1rem" }}>
      <p className="faint" style={{ fontSize: "0.74rem", marginBottom: "0.5rem", letterSpacing: "0.08em" }}>
        {title}
      </p>
      <div className="chip-row">{children}</div>
    </div>
  );
}

function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button onClick={onClick} className="chip" aria-pressed={active}>
      {children}
    </button>
  );
}
