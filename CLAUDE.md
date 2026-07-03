# ITIA Art Studio

Context document for Claude Code. Read this first, in every session, before touching code.
This file is the single source of truth for the project's architecture and rules.

---

## 1. What this is

ITIA Art Studio is a **token-gated web app** for the ITIA NFT project. A holder connects
their wallet, the server verifies they own the gating NFT, and then they can upload a
reference image (their NFT) and generate new, professional ITIA-style art from it — while
the original identity/character of the NFT is preserved.

The app is **holders-only**. Ownership is verified **server-side** and must not be bypassable
from the client.

---

## 2. Current status

- **Phase 1 (now):** the secure mini-app — wallet connect, server-side token-gating,
  multi-provider image generation (Emotion Generator + Surprise Me), admin panel, minimal DB.
- **Phase 2 (later):** badges, point system, leaderboard, identity cards. Reference: R3ORDR
  by Dario De Siena (gamification + identity layer). Do **not** build Phase 2 yet.

---

## 3. Tech stack

- **Framework:** Next.js 14 (App Router) + TypeScript. Frontend (React) + server API routes.
- **Wallet:** wagmi / viem + RainbowKit, WalletConnect for mobile.
- **Auth / gating:** SIWE (Sign-In With Ethereum) session + server-side `balanceOf` check.
- **Chain:** Ethereum mainnet. NFT standard: **ERC-1155**.
- **Image generation:** provider-abstracted. Gemini (Nano Banana) first, OpenAI (gpt-image-2) second.
- **DB:** Supabase / Postgres (minimal in Phase 1).
- **Host:** Vercel. Surfaced at the `app.itia.xyz` subdomain *(placeholder — confirm real domain).*
- **Integration:** the existing WordPress site links out to the subdomain. No iframe for the
  wallet flow (see §5).

---

## 4. Iron rules (non-negotiable)

1. **Secrets stay server-side.** `GEMINI_API_KEY`, `OPENAI_API_KEY`, `DATABASE_URL`, RPC keys,
   session secret — never in client code, never `NEXT_PUBLIC_`, never in WordPress. All
   generation and gating calls happen in API routes.
2. **Gating is server-side only.** Verify wallet ownership with SIWE + on-chain `balanceOf`.
   Never trust an address sent from the client. No client-side / WordPress-plugin gating.
3. **Styles are sealed.** Each style pack is fully self-contained and namespaced. Vocabulary
   never crosses between styles. It must be technically impossible for two styles to mix in
   one prompt.
4. **One central API key per provider pays for everyone.** ITIA's keys serve all holders.
   Therefore per-wallet rate limits + a global budget cap are mandatory from day one.
5. **`/reference` is read-only.** It is the old prototype, kept only to extract proven prompts.
   Never build on its structure. It is gitignored and excluded from the build.

---

## 5. Why subdomain, not iframe

The app's core is wallet connection. Browser wallet extensions often don't inject into a
cross-origin iframe, and mobile WalletConnect deep-links break inside iframes. A subdomain
(`app.itia.xyz`) is a first-class origin where wallets behave normally. WordPress just adds an
"Enter Studio" button that links to it. WordPress never runs backend logic for this app and
never sees any secret.

---

## 6. Folder structure

```
itia-studio/
  CLAUDE.md                     ← this file
  .env.local                    ← real secrets (never committed)
  .env.example                  ← template, no real values
  reference/                    ← read-only prototype, gitignored, NOT compiled
  src/
    app/
      page.tsx                  ← landing / connect wallet
      studio/page.tsx           ← main studio UI (gated)
      admin/page.tsx            ← admin dashboard (wallet allowlist)
      api/
        auth/nonce/route.ts     ← SIWE nonce
        auth/verify/route.ts    ← SIWE verify → session
        auth/logout/route.ts
        gate/check/route.ts     ← server-side balanceOf ownership check
        generate/route.ts       ← image generation (gated + rate-limited)
        admin/stats/route.ts
        admin/styles/route.ts
        admin/settings/route.ts
    lib/
      auth/siwe.ts              ← nonce / verify / session helpers
      gating/config.ts          ← CONTRACT, ALLOWED_IDS, MIN_BALANCE (placeholders)
      gating/check-ownership.ts ← viem balanceOf
      providers/types.ts        ← ImageProvider interface
      providers/gemini.ts       ← Gemini adapter (Nano Banana)
      providers/openai.ts       ← OpenAI adapter (gpt-image-2)
      providers/index.ts        ← provider registry + fallback
      styles/types.ts
      styles/index.ts           ← style registry: styleId → pack
      styles/itia-style-a/      ← anchor.ts emotions.ts scenes.ts effects.ts guards.ts meta.ts
      styles/itia-style-b/      ← same shape, sealed
      prompt/build-prompt.ts    ← buildPrompt(styleId, mode, selections)
      cost/rate-limit.ts        ← per-wallet caps
      cost/budget.ts            ← global budget guard
      db/client.ts
      db/usage-log.ts
      db/settings.ts
      admin/allowlist.ts        ← ADMIN_WALLETS check
    components/                 ← UI
    config/app.ts
```

---

## 7. Subsystems

### Token-gating
SIWE proves the user controls the wallet; then `check-ownership.ts` calls `balanceOf(address, id)`
on the ERC-1155 contract via viem (over an RPC / Alchemy key). Access granted if balance > 0 for
an allowed id. **All gating inputs live in `gating/config.ts` as placeholders** (contract address,
allowed token ids, min balance, chain id) — these arrive later and are the *only* thing that
changes when they do.

### Image generation (provider abstraction)
One interface, `ImageProvider.generate({ referenceImage, prompt, options })`. Adapters:
`GeminiProvider`, `OpenAIProvider`. Important: **neither provider has a numeric strength knob** —
both are instruction-based image-to-image with strong identity preservation. So the
faithful-vs-surprise difference is controlled by **prompt wording**, identically across providers.
Provider is bound **per style** (in `meta.ts`); admin can override; registry supports fallback if
one provider errors or hits a rate limit.

### Style packs (sealed)
Each `styles/<id>/` is independent: its own `anchor`, `emotions`, `scenes`, `effects`, `guards`
(negative prompts that prevent drift into another style), and `meta` (id, display name, thumbnail,
default provider + model). `buildPrompt()` loads exactly one pack. Emotion lists may differ
between styles — the UI must render chips **dynamically from the active pack**, never from a
global hardcoded list.

### The two features (one engine)
Both feed `buildPrompt()` with the reference image always passed as image-to-image input.
- **Emotion Generator:** user picks chips — Emotion (required) → Scene / Subject / Effects
  (optional). Each chip maps to a curated prompt fragment in the active style pack. Subject only
  biases rendering of the existing character; it must never replace/break identity.
- **Surprise Me:** auto-builds the prompt. Two modes:
  - *Faithful* — fixed conservative instruction: preserve composition, pose, identity; only
    elevate rendering/lighting/finish.
  - *Surprise* — server randomly samples an emotion+effect from the active pack and injects it,
    so each tap differs, while keeping character identity and silhouette.

### Admin panel
Auth = **wallet allowlist** (`ADMIN_WALLETS` in env). Owner connects wallet → server checks
address → admin role via the same SIWE session. `/admin` is server-protected. Capabilities:
usage + cost dashboard (total / per-wallet / spend vs budget), enable/disable + reorder styles,
set per-style provider/model, view/adjust allowed token ids + min balance, set rate limits +
budget cap, recent-generations gallery for moderation.

### Cost controls
Central keys pay for all holders, so: per-wallet daily cap, global budget cap, and an alert
threshold — enforced server-side in `cost/`. Default split: Emotion → Gemini Pro (quality),
Surprise → Gemini Flash (volume/cost).

### Database (minimal in Phase 1)
Two purposes only: (a) admin-editable settings, (b) a usage/generation log. The same log seeds
the Phase 2 point system, so generations are logged from day one. Phase 2 expands this DB; no
rewrite.

---

## 8. Build order

Build one piece at a time, test, review, then proceed. Do not generate everything at once.

1. Next.js skeleton + folder structure + empty config files.
2. Wallet connect + SIWE session.
3. Server-side token-gating (`balanceOf`) — the door locks.
4. Provider layer + Gemini + first style pack (from `/reference` prompts) → one full
   end-to-end generation (faithful + surprise).
5. Upload + generate UI (the studio page).
6. Second provider (OpenAI) + per-style provider binding + fallback.
7. Style registry with multiple sealed styles + dynamic chip UI.
8. Rate-limit + budget cap + minimal DB (usage log).
9. Admin panel (allowlist, dashboard, style on/off).
10. Deploy to Vercel + subdomain + WordPress button.

---

## 9. Using /reference

The zipped prototype (Google AI Studio export) lives in `/reference`. It is **reference only**.
Extract from it: the faithful-mode prompt, the surprise-mode prompt, the exact Gemini call /
model, and how it handles the input image (base64). These seed the first style pack and the
Gemini adapter. Do not adopt its project structure.

---

## 10. Pending (placeholders until provided)

- NFT contract address (ERC-1155, Ethereum mainnet).
- Allowed token id(s) and minimum balance for gating.
- Billing enabled on the Gemini key and the OpenAI key (OpenAI may need org verification).
- Real production domain for the subdomain.

These do not block building the structure. Gating config stays placeholder until they arrive.

---

## 11. Conventions

- Package/repo/path naming: kebab-case, no spaces.
- Every secret has an entry in `.env.example` (empty) and a real value only in `.env.local`.
- API routes validate the SIWE session before doing any work; gated routes also re-check the
  session, not a client-supplied address.
- Keep style prompt dictionaries in code (quality control); keep toggles/ordering/settings in DB.
