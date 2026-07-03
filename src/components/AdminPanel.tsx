"use client";

// Admin panel UI (CLAUDE.md §7, step 9). Styled with the shared design tokens
// (globals.css) to match the studio. Data comes from the admin-only api/admin/*
// routes (which re-check the allowlist server-side); only presentation lives here.
import { useCallback, useEffect, useState } from "react";

interface Stats {
  totalCount: number;
  totalSpend: number;
  budgetCap: number;
  perWallet: { walletAddress: string; count: number; spend: number }[];
  recent: {
    walletAddress: string;
    createdAt: number;
    styleId: string;
    mode: string;
    provider: string;
    success: boolean;
    estimatedCost: number;
  }[];
}

interface StyleRow {
  id: string;
  displayName: string;
  enabled: boolean;
  order: number;
  provider: string;
  codeProvider: string;
}

interface Gating {
  contract: string;
  allowedIds: string[];
  minBalance: string;
  chainId: number;
  isConfigured: boolean;
  source: { contract: string; allowedIds: string; minBalance: string };
  defaults: { contract: string; allowedIds: string[]; minBalance: string };
}

interface Caps {
  perWalletPerDay: number;
  budgetCapUsd: number;
  defaults: { perWalletPerDay: number; budgetCapUsd: number };
  gating: Gating;
}

export function AdminPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [styles, setStyles] = useState<StyleRow[]>([]);
  const [caps, setCaps] = useState<Caps | null>(null);
  const [rateInput, setRateInput] = useState("");
  const [budgetInput, setBudgetInput] = useState("");
  const [contractInput, setContractInput] = useState("");
  const [idsInput, setIdsInput] = useState("");
  const [minBalInput, setMinBalInput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, st, cp] = await Promise.all([
      fetch("/api/admin/stats").then((r) => r.json()),
      fetch("/api/admin/styles").then((r) => r.json()),
      fetch("/api/admin/settings").then((r) => r.json()),
    ]);
    setStats(s);
    setStyles(st.styles ?? []);
    setCaps(cp);
    setRateInput(String(cp.perWalletPerDay));
    setBudgetInput(String(cp.budgetCapUsd));
    setContractInput(cp.gating.contract);
    setIdsInput(cp.gating.allowedIds.join(", "));
    setMinBalInput(cp.gating.minBalance);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStyle(styleId: string, patch: Partial<StyleRow>) {
    const r = await fetch("/api/admin/styles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ styleId, ...patch }),
    });
    const data = await r.json();
    if (!r.ok) return setMsg(data.error ?? "Update failed");
    setStyles(data.styles);
    setMsg(`Updated ${styleId}`);
  }

  async function saveCaps() {
    const r = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        perWalletPerDay: Number(rateInput),
        budgetCapUsd: Number(budgetInput),
      }),
    });
    const data = await r.json();
    if (!r.ok) return setMsg(data.error ?? "Save failed");
    setCaps(data);
    setMsg("Caps saved");
    load(); // refresh stats (budget cap shown there)
  }

  async function saveGating() {
    const r = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gating: {
          contract: contractInput.trim(),
          allowedIds: idsInput,
          minBalance: minBalInput.trim(),
        },
      }),
    });
    const data = await r.json();
    if (!r.ok) return setMsg(data.error ?? "Save failed"); // invalid input → not saved
    setCaps(data);
    setMsg("Gating settings saved");
  }

  const spendPct =
    stats && stats.budgetCap > 0
      ? Math.min(100, Math.round((stats.totalSpend / stats.budgetCap) * 100))
      : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {msg && (
        <p className="notice notice-success" style={{ marginBottom: "1rem" }}>
          {msg}
        </p>
      )}

      {/* Dashboard */}
      <section className="admin-card">
        <H2>Usage &amp; cost</H2>
        {stats ? (
          <>
            <p className="sub" style={{ color: "var(--text)" }}>
              Total generations: <span className="stat-strong">{stats.totalCount}</span>{" "}
              · Spend: <span className="stat-strong">${stats.totalSpend.toFixed(3)}</span>{" "}
              <span className="faint">/ ${stats.budgetCap} ({spendPct}%)</span>
            </p>
            <div className="meter" aria-hidden>
              <span style={{ width: `${spendPct}%` }} />
            </div>
            <div style={{ marginTop: "1.1rem" }}>
              <Table
                head={["Wallet", "Count", "Spend"]}
                rows={stats.perWallet.map((w) => [
                  short(w.walletAddress),
                  String(w.count),
                  "$" + w.spend.toFixed(3),
                ])}
                empty="No generations yet."
              />
            </div>
          </>
        ) : (
          <p className="faint">Loading…</p>
        )}
      </section>

      {/* Caps */}
      <section className="admin-card">
        <H2>Cost caps</H2>
        {caps && (
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
            <Field label={`Rate limit / wallet / day (default ${caps.defaults.perWalletPerDay})`}>
              <input
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="adm-input"
                inputMode="numeric"
              />
            </Field>
            <Field label={`Budget cap USD (default ${caps.defaults.budgetCapUsd})`}>
              <input
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="adm-input"
                inputMode="decimal"
              />
            </Field>
            <button onClick={saveCaps} className="btn btn-primary">
              Save caps
            </button>
          </div>
        )}
      </section>

      {/* Gating / NFT contract */}
      <section className="admin-card">
        <H2>Gating / NFT contract</H2>
        {caps && (
          <>
            <p className="sub" style={{ marginBottom: "0.9rem" }}>
              Status:{" "}
              {caps.gating.isConfigured ? (
                <b style={{ color: "var(--success)" }}>configured — gating active</b>
              ) : (
                <b style={{ color: "var(--warn)" }}>
                  not configured — fail-closed (everyone denied)
                </b>
              )}{" "}
              <span className="faint">
                (source: contract={caps.gating.source.contract}, ids=
                {caps.gating.source.allowedIds})
              </span>
            </p>
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
              <Field label="Contract address (ERC-1155, mainnet)">
                <input
                  value={contractInput}
                  onChange={(e) => setContractInput(e.target.value)}
                  className="adm-input"
                  style={{ width: 380, maxWidth: "100%" }}
                  placeholder="0x…"
                  spellCheck={false}
                />
              </Field>
              <Field label="Allowed token id(s) — one or comma-separated">
                <input
                  value={idsInput}
                  onChange={(e) => setIdsInput(e.target.value)}
                  className="adm-input"
                  style={{ width: 180, maxWidth: "100%" }}
                  placeholder="e.g. 1  or  1, 2, 3"
                />
              </Field>
              <Field label="Min balance">
                <input
                  value={minBalInput}
                  onChange={(e) => setMinBalInput(e.target.value)}
                  className="adm-input"
                  style={{ width: 90 }}
                  inputMode="numeric"
                />
              </Field>
              <button onClick={saveGating} className="btn btn-primary">
                Save gating
              </button>
            </div>
            <p className="faint" style={{ fontSize: "0.72rem", marginTop: "0.7rem" }}>
              Saved here (DB) — overrides the code placeholder with no redeploy.
              Invalid addresses/ids are rejected and never saved. To gate on the
              whole collection, list every allowed id (Phase 1 uses ERC-1155
              balanceOf, which is per-id).
            </p>
          </>
        )}
      </section>

      {/* Styles */}
      <section className="admin-card">
        <H2>Styles</H2>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          {styles.map((s) => (
            <div key={s.id} className="adm-style-row" data-enabled={s.enabled}>
              <b style={{ minWidth: 190, flex: 1 }}>{s.displayName}</b>
              <label className="adm-inline">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => updateStyle(s.id, { enabled: e.target.checked })}
                />
                enabled
              </label>
              <label className="adm-inline">
                order
                <input
                  type="number"
                  value={s.order}
                  onChange={(e) => updateStyle(s.id, { order: Number(e.target.value) })}
                  className="adm-input"
                  style={{ width: 64 }}
                />
              </label>
              <label className="adm-inline">
                provider
                <select
                  value={s.provider}
                  onChange={(e) => updateStyle(s.id, { provider: e.target.value })}
                  className="adm-select"
                >
                  <option value="gemini">gemini</option>
                  <option value="openai">openai</option>
                </select>
              </label>
              <span className="faint" style={{ fontSize: "0.72rem" }}>
                (code default: {s.codeProvider})
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Recent generations (moderation) */}
      <section className="admin-card">
        <H2>Recent generations</H2>
        <Table
          head={["When", "Wallet", "Style", "Mode", "Provider", "OK"]}
          rows={(stats?.recent ?? []).map((r) => [
            new Date(r.createdAt).toLocaleString(),
            short(r.walletAddress),
            r.styleId,
            r.mode,
            r.provider,
            r.success ? "✓" : "✕",
          ])}
          empty="No generations yet."
        />
      </section>
    </div>
  );
}

function short(a: string) {
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <p className="label" style={{ marginBottom: "0.9rem" }}>
      {children}
    </p>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Table({
  head,
  rows,
  empty,
}: {
  head: string[];
  rows: string[][];
  empty: string;
}) {
  if (rows.length === 0) return <p className="faint">{empty}</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="adm-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
