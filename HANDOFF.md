# ITIA Art Studio — Handoff

For a developer who has never seen this project. Read
[CLAUDE.md](./CLAUDE.md) first — it is the architectural source of truth and its
"iron rules" are non-negotiable. This doc is the friendly tour.

---

## 1. What it is, in plain language

A **holders-only** web app for the ITIA NFT project. A user connects their wallet,
the **server** verifies they own the gating NFT, and then they can upload their NFT
image and generate new, professional ITIA-style art from it — while keeping the
character's identity. One central API key per provider pays for all holders, so
there are per-wallet rate limits and a global budget cap.

Two ways to generate (one engine underneath):
- **Emotion Generator** — pick chips: Emotion (required) + Scene/Subject + Effects.
- **Surprise Me** — one tap: *Faithful* (just elevate the render) or *Surprise*
  (random emotion+effect, same character).

There is **no prompt textbox**. The user never sees or types the prompt; the server
builds a hidden, sealed prompt from the selected style pack.

---

## 2. Tech stack

Next.js 14 (App Router) + TypeScript · wagmi/viem + RainbowKit (wallet) · SIWE +
iron-session (auth) · viem `balanceOf` (gating) · Gemini + OpenAI (image, provider-
abstracted) · Supabase/Postgres (`pg`) · Vercel (host).

---

## 3. Folder structure (the important parts)

```
src/
  app/
    page.tsx                landing / connect + SIWE sign-in
    studio/page.tsx         the studio (server-GATED: session + ownership)
    admin/page.tsx          admin panel (server-GATED: ADMIN_WALLETS allowlist)
    api/
      auth/{nonce,verify,logout}   SIWE session
      gate/check                   server-side ownership check
      generate                     the gated generation endpoint
      admin/{stats,styles,settings} admin-only APIs
  components/                client UI (SignInPanel, StudioGenerator, AdminPanel)
  config/
    app.ts                  cost-cap defaults (rate limit, budget)
    wagmi.ts                wallet config (mainnet, WalletConnect)
  lib/
    auth/{siwe,session}     nonce/verify + encrypted cookie session
    gating/{config,check-ownership}   ★ config = the only go-live edit; balanceOf
    providers/{types,gemini,openai,index}   ImageProvider + registry + fallback
    styles/                 ★ SEALED style packs (one folder per style)
    prompt/build-prompt.ts  buildPrompt(styleId, mode, selections) — one pack only
    cost/{rate-limit,budget}   per-wallet cap + global budget guard
    db/{client,usage-log,settings}   Postgres or in-memory; usage log + settings
    admin/allowlist.ts      ADMIN_WALLETS check (off the session address)
reference/                  ★ read-only old prototype (gitignored, NOT compiled)
```

`★` = the things to be most careful with.

---

## 4. How security works (do not weaken)

- **Gating is server-side only.** SIWE proves the user controls the wallet; then
  `check-ownership.ts` calls ERC-1155 `balanceOf` via viem. Access requires
  balance ≥ `MIN_BALANCE` on an allowed id.
- **Every gated route re-checks independently** and reads the wallet address
  **only from the server session**, never from the request body/query/header.
  `/api/generate` re-verifies ownership even though `/studio` is gated — it is a
  public endpoint and could be called directly.
- **Admin = wallet allowlist** (`ADMIN_WALLETS`) + a valid SIWE session, checked
  server-side on `/admin` and every `/api/admin/*` route.
- **Secrets stay server-side.** Only `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (a
  public id) reaches the browser. No provider/DB/session secret is ever in client
  code. The assembled prompt is returned to the client **only in dry-run**.

## 5. The generation path (order matters)

`/api/generate` runs, in this exact order, **before** any expensive provider call:

1. SIWE session present? else 401
2. on-chain ownership? else 403
3. per-wallet rate limit? else 429
4. global budget? else 503
5. validate input (styleId exists + enabled, mode, chip ids) else 400
6. `buildPrompt` (loads exactly one sealed pack) → `generateForStyle` (style's
   bound provider, auto-fallback to the other on failure)
7. log the usage row (seeds Phase 2 points; feeds rate-limit/budget)

Rejected requests never reach the provider and are never logged/charged.

## 6. Sealed styles — the philosophy

Each `lib/styles/<id>/` pack is fully self-contained: its own `anchor`, `emotions`,
`scenes`, `effects`, `guards`, `meta`. **Vocabulary never crosses between styles** —
not even a guard may name another style's signature words. `buildPrompt` loads
exactly one pack, so it is technically impossible to mix two styles in one prompt.
Adding a style = add a new folder with the same six files and register it in
`lib/styles/index.ts`; never share fragments between packs. Prompt dictionaries
live in **code** (quality control); only toggle/order/provider live in the DB.

## 7. Admin panel

`/admin` (allowlisted wallets). It shows the usage + cost dashboard (total / per-
wallet / spend vs budget), recent generations for moderation, lets you
enable/disable + reorder styles and set a style's provider, and edit the rate-limit
and budget caps. Style toggles/order/provider and the caps are stored in the DB and
**override** the code defaults; the prompt dictionaries stay in code.

## 8. Run / deploy / rollback

- **Local:** `npm install` → `cp .env.example .env.local` (set `SESSION_SECRET`) →
  `npm run dev`. Works fully in dry-run + in-memory with no keys.
- **Deploy:** Vercel, Next.js preset, set env vars (see [DEPLOYMENT.md](./DEPLOYMENT.md)).
- **Rollback:** Vercel → Deployments → previous deployment → **Promote to
  Production** (immutable, instant, no rebuild).

## 9. Dry-run & in-memory fallbacks (why nothing is hardcoded)

Two explicit switches keep the whole app runnable without live services, and both
flip to production purely via env:
- **No `GEMINI_API_KEY`/`OPENAI_API_KEY`** ⇒ that provider returns the request it
  *would* send instead of calling out (`result.dryRun = true`).
- **No `DATABASE_URL`** ⇒ a NON-PERSISTENT in-memory store (logged with a warning).

When the keys/DB are set, the real path activates with no code change.

## 10. Where a new developer starts

1. Read [CLAUDE.md](./CLAUDE.md) (rules) then this file.
2. `npm install && npm run dev`, open `/` and click through connect → studio.
3. Read `lib/prompt/build-prompt.ts` and one style pack to see how prompts form.
4. Read `app/api/generate/route.ts` to see the gate order end-to-end.
5. For go-live, the only code edit is `lib/gating/config.ts`; everything else is
   env. See [GO-LIVE.md](./GO-LIVE.md).

**Do NOT** build Phase 2 (badges/points/leaderboard) yet, and **do not** build on
`/reference` — it is a read-only prompt source, gitignored and not compiled.
