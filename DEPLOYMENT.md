# ITIA Art Studio — Deployment Guide

How to deploy this app to **Vercel** and exactly which environment variables it
needs. Pairs with [GO-LIVE.md](./GO-LIVE.md) (the step-by-step launch checklist)
and [HANDOFF.md](./HANDOFF.md) (architecture for the next developer).

> Phase 1 only. No real keys are required to build or run; missing keys/DB simply
> activate the built-in **dry-run** (no provider call) and **in-memory** (no DB)
> fallbacks. Production behaviour turns on purely by setting the env vars below —
> no code changes.

---

## 1. Hosting model

- **Framework:** Next.js 14 (App Router). Deploys to Vercel with zero custom build
  config — `npm run build` is the build command, output is the default `.next`.
- **Runtime:** all API routes run on the **Node.js** serverless runtime (the App
  Router default). `pg` and the provider SDKs require Node — do **not** set any
  route to the Edge runtime.
- **Domain:** served at a first-class subdomain, e.g. `app.itia.xyz` (confirm the
  real domain). WordPress only links out to it — see [HANDOFF.md](./HANDOFF.md) §
  "WordPress button". No iframe (wallets need a first-class origin).

---

## 2. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production,
and ideally Preview). Everything except `NEXT_PUBLIC_*` is server-side only and
must never be exposed to the browser.

| Variable | Required? | Where it comes from | Notes |
|---|---|---|---|
| `SESSION_SECRET` | **Yes** | You generate it | iron-session cookie encryption key. Must be ≥ 32 chars. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Rotate ⇒ logs everyone out. |
| `GEMINI_API_KEY` | For real gen | Google AI Studio → *Get API key* (billing-enabled project) | Primary provider (Nano Banana). If unset ⇒ Gemini runs in dry-run. |
| `OPENAI_API_KEY` | For real gen | OpenAI dashboard → *API keys* | Fallback provider (`gpt-image-2`). **`gpt-image-*` requires the org to complete identity verification** in OpenAI settings, otherwise image calls 403. If unset ⇒ OpenAI runs in dry-run. |
| `DATABASE_URL` | Recommended | Supabase → Project → *Connect* → Connection string | Use the **connection pooler** URL (host `...pooler.supabase.com`, port **6543**, transaction mode) for serverless, and keep `?sslmode=require`. If unset ⇒ NON-PERSISTENT in-memory store (usage log, rate-limit, budget, admin settings all reset on restart). |
| `MAINNET_RPC_URL` | Recommended | Alchemy or Infura (Ethereum mainnet HTTPS URL) | Used for the ERC-1155 `balanceOf` gating call. If unset ⇒ viem's default public RPC (rate-limited; fine for testing, not production). |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | For mobile wallets | Reown Cloud (cloud.reown.com, formerly WalletConnect) | The **only** public var. Needed for mobile WalletConnect deep-links; browser-extension wallets work without it. |
| `ADMIN_WALLETS` | For admin panel | You decide | Comma-separated wallet addresses allowed into `/admin`. Case-insensitive. Empty ⇒ nobody can reach the admin panel. |
| `RPC_URL`, `ALCHEMY_API_KEY` | Optional | — | Reserved spare slots in `.env.example`; not read by current code. |

The canonical (empty) template is [.env.example](./.env.example). Real values go
**only** in Vercel env (or `.env.local` for local dev — which is gitignored).

### Not an env var: gating config

The NFT gating inputs (contract address, allowed token id(s), min balance) are
**not** env vars. They resolve **DB override first, then code config** — so there
are two ways to set them:

**Recommended — Admin panel (no code change, no redeploy).** Once the NFT launches,
an admin opens `/admin → Gating / NFT contract`, enters the contract address +
token id(s) + min balance, and saves. The value is stored in the DB and overrides
the code placeholder immediately. Invalid addresses/ids are rejected and never
saved. This is the normal go-live path — see [GO-LIVE.md](./GO-LIVE.md). (Requires
`DATABASE_URL` for the value to persist; without it the in-memory store resets on
restart.)

**Fallback / initial default — code config.** The placeholders live at
[`src/lib/gating/config.ts`](./src/lib/gating/config.ts) and are used whenever there
is no DB override. You may bake real values here too (then commit + redeploy):

```ts
CONTRACT: "0x…"        // ERC-1155 contract address, Ethereum mainnet
ALLOWED_IDS: [1n, …]   // token id(s) that grant access
MIN_BALANCE: 1n        // minimum balance across allowed ids
CHAIN_ID: 1            // Ethereum mainnet
```

**Fail-closed:** until a valid contract + at least one token id is set (in the DB
**or** in code), gating **denies everyone** — the door stays locked. The zero-address
placeholder therefore keeps the studio locked until real values are configured.

---

## 3. Deploy steps (no real keys needed to verify the build)

1. Push the repo to GitHub/GitLab and **Import Project** in Vercel.
2. Framework preset: **Next.js** (auto-detected). Build command `npm run build`,
   install `npm install`. No overrides needed.
3. Add the env vars from §2 (at least `SESSION_SECRET` for a healthy session).
4. Deploy. The first build should succeed with or without provider keys.
5. Add the custom domain (`app.itia.xyz`) under **Settings → Domains**.

Rollback: Vercel keeps every deployment immutable — **Deployments → pick a previous
one → Promote to Production**. No rebuild needed. (See [HANDOFF.md](./HANDOFF.md).)

---

## 4. Local development

```bash
npm install
cp .env.example .env.local        # fill SESSION_SECRET at minimum
npm run dev                        # http://localhost:3000
```

With no keys/DB you still get a fully working app in dry-run + in-memory mode.

---

## 5. Pre-deploy health checks

```bash
npm run typecheck    # tsc --noEmit — must be clean
npm run build        # next build — must be clean
```

Both must pass before promoting to production.
