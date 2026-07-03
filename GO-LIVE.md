# ITIA Art Studio — Go-Live Checklist

The step-by-step runbook for the moment of launch (build step 10-b). Do these in
order. Pairs with [DEPLOYMENT.md](./DEPLOYMENT.md) (env reference) and
[HANDOFF.md](./HANDOFF.md) (architecture).

Legend: ☐ = action · 🔑 = produces a secret/value you'll paste into Vercel.

---

## Phase A — Accounts & keys (gather everything first)

- ☐ **Vercel** account + this repo imported as a project.
- ☐ **Supabase** project created. 🔑 Copy the **pooler** connection string
  (host `...pooler.supabase.com`, port **6543**, transaction mode), keep
  `?sslmode=require` → this is `DATABASE_URL`.
- ☐ **Alchemy or Infura**: create an Ethereum **mainnet** app. 🔑 HTTPS URL →
  `MAINNET_RPC_URL`.
- ☐ **Google AI Studio**: get a `GEMINI_API_KEY` on a **billing-enabled** project. 🔑
- ☐ **OpenAI**: create an `OPENAI_API_KEY`. 🔑 **Complete org identity
  verification** (required for `gpt-image-*`), or image calls will 403.
- ☐ **Reown Cloud** (cloud.reown.com): create a project. 🔑 Project id →
  `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`.
- ☐ **Session secret**: 🔑 `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` → `SESSION_SECRET`.
- ☐ **Admin wallets**: decide the admin address(es) → `ADMIN_WALLETS` (comma-separated).
- ☐ **Gating facts from the ITIA team**: the ERC-1155 **contract address**, the
  **allowed token id(s)**, and the **minimum balance** for access.

## Phase B — Configure gating (two ways; pick one)

Gating resolves the contract/ids/min-balance from the **DB override first**, then
falls back to the code config. So there are two ways to set it — and **gating is
fail-closed**: until a valid contract + at least one token id is set (in the DB
**or** in code), `checkOwnership` returns `false` and the studio stays locked for
everyone.

**Option 1 — Admin panel (recommended; no code change, no redeploy).**
When the NFT launches you do **not** need to touch code. An admin simply:
- ☐ Connects an `ADMIN_WALLETS` wallet → opens `/admin` → **Gating / NFT contract**.
- ☐ Enters the **contract address**, the **allowed token id(s)** (one, or
  comma-separated), and the **min balance**, then **Save gating**.
- ☐ Invalid addresses/ids are rejected and never saved; on a valid save the panel
  shows *"configured — gating active"* and the site goes live immediately.

This is the normal path for go-live: the contract can be entered the moment it
exists, straight from the panel, with no deploy.

**Option 2 — Code config (initial default / fallback).**
Optionally bake the values into [`src/lib/gating/config.ts`](./src/lib/gating/config.ts)
(useful as the fallback before any admin override exists):
  - `CONTRACT` → the real ERC-1155 address
  - `ALLOWED_IDS` → e.g. `[1n]` (note the `n` — they are `bigint`s)
  - `MIN_BALANCE` → e.g. `1n`
  - `CHAIN_ID` → `1` (Ethereum mainnet)
  - ☐ Commit + redeploy. (While `CONTRACT` is the zero address, gating denies everyone.)

## Phase C — Configure Vercel env

- ☐ In Vercel → Settings → Environment Variables (Production), add all of:
  `SESSION_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `DATABASE_URL`,
  `MAINNET_RPC_URL`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`, `ADMIN_WALLETS`.
- ☐ Double-check **no secret** is in a `NEXT_PUBLIC_*` var except the WalletConnect
  project id.

## Phase D — Deploy

- ☐ Trigger a production deploy (push to the production branch or **Redeploy**).
- ☐ Confirm the build is green.
- ☐ Add/confirm the custom domain (e.g. `app.itia.xyz`) under Settings → Domains.

## Phase E — Smoke tests (in production)

- ☐ **Wallet connect:** open the domain, connect a browser-extension wallet; on
  mobile, connect via WalletConnect (verifies the Reown project id).
- ☐ **SIWE:** sign in; confirm you land authenticated (no errors in the console).
- ☐ **Set gating (if not already):** if you used Option 1, an admin opens `/admin`
  → **Gating / NFT contract**, enters the contract + token id(s) + min balance, and
  saves. Confirm the status reads *"configured — gating active"*. Until this is
  valid, gating is fail-closed and everyone is denied.
- ☐ **Gating — holder:** with a wallet that **holds** the gating NFT, open
  `/studio` and confirm access is granted. Optionally hit `/api/gate/check` →
  `{ "allowed": true }`.
- ☐ **Gating — non-holder:** with a wallet that does **not** hold it, confirm
  `/studio` shows "Access closed" and `/api/gate/check` → `{ "allowed": false }`.
- ☐ **First real generation:** as a holder, upload an NFT image and run Faithful,
  Surprise, and an Emotion selection. Confirm an image returns (not a dry-run note)
  and `result.dryRun` is `false`.
- ☐ **Admin:** connect an `ADMIN_WALLETS` wallet, open `/admin`; confirm the
  dashboard loads, the new generations appear in "Recent", spend is counting, and a
  non-admin wallet gets "Access closed" / 403.
- ☐ **Cost guards:** sanity-check the rate-limit and budget caps in the admin panel;
  adjust if needed.

## Phase F — WordPress button

- ☐ Add an **"Enter Studio"** button/link on the WordPress site pointing to the
  subdomain (e.g. `https://app.itia.xyz`). Plain link — WordPress runs no backend
  logic and holds no secret. **No iframe** (wallets need a first-class origin).

## Phase G — Post-launch

- ☐ Watch the admin dashboard for spend vs budget and per-wallet usage.
- ☐ Know the rollback: Vercel → Deployments → previous → **Promote to Production**.
- ☐ If a provider misbehaves, the registry auto-falls back to the other provider;
  the admin "Recent" list shows which provider actually served each generation.

---

**Done = launched.** Phase 2 (badges/points/leaderboard) is intentionally out of
scope — the usage log has been recorded from day one to seed it later.
