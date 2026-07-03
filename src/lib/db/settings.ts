// Admin-editable settings (CLAUDE.md §7 Database, §11).
// Toggles / ordering / provider / caps / gating live in the DB and OVERRIDE the
// code defaults; the prompt dictionaries themselves stay in code (quality
// control). Everything falls back to config / code meta when no DB override.
import { getAddress, isAddress } from "viem";

import { APP_CONFIG } from "@/config/app";
import { GATING_CONFIG } from "@/lib/gating/config";
import { getStylePack, listAllStyleMetas } from "@/lib/styles";

import { getDb } from "./client";

// ---- Cost caps (override config defaults from step 8) ----
const KEY_RATE = "rateLimitPerWalletPerDay";
const KEY_BUDGET = "budgetCapUsd";

export async function getEffectiveRateLimit(): Promise<number> {
  const v = await getDb().getSetting(KEY_RATE);
  const n = v != null ? Number(v) : NaN;
  return Number.isFinite(n) ? n : APP_CONFIG.rateLimit.perWalletPerDay;
}

export async function getEffectiveBudgetCap(): Promise<number> {
  const v = await getDb().getSetting(KEY_BUDGET);
  const n = v != null ? Number(v) : NaN;
  return Number.isFinite(n) ? n : APP_CONFIG.budget.capUsd;
}

export interface CapsSettings {
  perWalletPerDay: number;
  budgetCapUsd: number;
  defaults: { perWalletPerDay: number; budgetCapUsd: number };
}

export async function getCapsSettings(): Promise<CapsSettings> {
  return {
    perWalletPerDay: await getEffectiveRateLimit(),
    budgetCapUsd: await getEffectiveBudgetCap(),
    defaults: {
      perWalletPerDay: APP_CONFIG.rateLimit.perWalletPerDay,
      budgetCapUsd: APP_CONFIG.budget.capUsd,
    },
  };
}

export async function updateCapsSettings(patch: {
  perWalletPerDay?: number;
  budgetCapUsd?: number;
}): Promise<void> {
  const db = getDb();
  if (patch.perWalletPerDay != null && Number.isFinite(patch.perWalletPerDay)) {
    await db.setSetting(KEY_RATE, String(Math.max(0, Math.floor(patch.perWalletPerDay))));
  }
  if (patch.budgetCapUsd != null && Number.isFinite(patch.budgetCapUsd)) {
    await db.setSetting(KEY_BUDGET, String(Math.max(0, patch.budgetCapUsd)));
  }
}

// ---- Style settings (enabled / order / provider override code meta) ----
export interface EffectiveStyle {
  id: string;
  displayName: string;
  thumbnail?: string;
  enabled: boolean;
  order: number;
  provider: string; // effective provider
  codeProvider: string; // the style's code-default provider
}

async function overrideMap() {
  const rows = await getDb().getAllStyleSettings();
  return new Map(rows.map((r) => [r.styleId, r]));
}

export async function getEffectiveStyles(): Promise<EffectiveStyle[]> {
  const overrides = await overrideMap();
  return listAllStyleMetas()
    .map((m) => {
      const o = overrides.get(m.id);
      return {
        id: m.id,
        displayName: m.displayName,
        thumbnail: m.thumbnail,
        enabled: o ? o.enabled : m.enabled,
        order: o ? o.sortOrder : m.order,
        provider: o ? o.provider : m.provider,
        codeProvider: m.provider,
      };
    })
    .sort((a, b) => a.order - b.order);
}

export async function getEnabledStyles(): Promise<EffectiveStyle[]> {
  return (await getEffectiveStyles()).filter((s) => s.enabled);
}

export async function isStyleEnabled(styleId: string): Promise<boolean> {
  const s = (await getEffectiveStyles()).find((x) => x.id === styleId);
  return !!s && s.enabled;
}

export async function getEffectiveProvider(styleId: string): Promise<string> {
  const s = (await getEffectiveStyles()).find((x) => x.id === styleId);
  // Falls back to the code-default provider if somehow missing.
  return s?.provider ?? getStylePack(styleId).meta.provider;
}

export async function updateStyleSetting(
  styleId: string,
  patch: { enabled?: boolean; order?: number; provider?: string },
): Promise<void> {
  // Validate against code (style must exist; provider must be a known one).
  const meta = getStylePack(styleId).meta; // throws if unknown style
  const current = (await getEffectiveStyles()).find((x) => x.id === styleId)!;

  const provider = patch.provider ?? current.provider;
  if (provider !== "gemini" && provider !== "openai") {
    throw new Error(`Unknown provider: ${provider}`);
  }

  await getDb().upsertStyleSetting({
    styleId: meta.id,
    enabled: patch.enabled ?? current.enabled,
    sortOrder: patch.order ?? current.order,
    provider,
  });
}

// ---- Gating (NFT contract) settings ----
// Admin-editable so that when the ITIA contract launches, the contract address +
// token id(s) + min balance can be entered from the panel WITHOUT a code change
// or redeploy. DB overrides win; otherwise we fall back to the code placeholders
// in gating/config.ts. fail-closed: an unset/invalid contract denies everyone.
const KEY_GATING_CONTRACT = "gatingContract";
const KEY_GATING_IDS = "gatingAllowedIds";
const KEY_GATING_MINBAL = "gatingMinBalance";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export interface EffectiveGatingConfig {
  contract: string;
  allowedIds: bigint[];
  minBalance: bigint;
  chainId: number;
  source: {
    contract: "db" | "config";
    allowedIds: "db" | "config";
    minBalance: "db" | "config";
  };
}

function parseIdList(raw: string): bigint[] {
  return raw
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      if (!/^\d+$/.test(x)) throw new Error(`Invalid token id: ${x}`);
      return BigInt(x);
    });
}

// Resolver used by check-ownership: DB first, then code config. Invalid DB values
// are ignored (fall back to config) so a bad row can never open the gate.
export async function getEffectiveGatingConfig(): Promise<EffectiveGatingConfig> {
  const db = getDb();
  const [dbContract, dbIds, dbMin] = await Promise.all([
    db.getSetting(KEY_GATING_CONTRACT),
    db.getSetting(KEY_GATING_IDS),
    db.getSetting(KEY_GATING_MINBAL),
  ]);

  let contract = GATING_CONFIG.CONTRACT as string;
  let contractSource: "db" | "config" = "config";
  if (dbContract && isAddress(dbContract)) {
    contract = getAddress(dbContract);
    contractSource = "db";
  }

  let allowedIds = GATING_CONFIG.ALLOWED_IDS;
  let idsSource: "db" | "config" = "config";
  if (dbIds != null) {
    try {
      allowedIds = parseIdList(dbIds);
      idsSource = "db";
    } catch {
      /* invalid stored ids → keep config (fail-closed) */
    }
  }

  let minBalance = GATING_CONFIG.MIN_BALANCE;
  let minSource: "db" | "config" = "config";
  if (dbMin != null) {
    try {
      const m = BigInt(dbMin);
      if (m > 0n) {
        minBalance = m;
        minSource = "db";
      }
    } catch {
      /* invalid → keep config */
    }
  }

  return {
    contract,
    allowedIds,
    minBalance,
    chainId: GATING_CONFIG.CHAIN_ID,
    source: { contract: contractSource, allowedIds: idsSource, minBalance: minSource },
  };
}

export interface GatingSettings {
  contract: string;
  allowedIds: string[]; // decimal strings for the UI
  minBalance: string;
  chainId: number;
  source: EffectiveGatingConfig["source"];
  // True only when the effective config can actually gate (real contract + ids).
  isConfigured: boolean;
  defaults: { contract: string; allowedIds: string[]; minBalance: string };
}

export async function getGatingSettings(): Promise<GatingSettings> {
  const eff = await getEffectiveGatingConfig();
  const isConfigured =
    isAddress(eff.contract) &&
    eff.contract !== ZERO_ADDRESS &&
    eff.allowedIds.length > 0;
  return {
    contract: eff.contract,
    allowedIds: eff.allowedIds.map((b) => b.toString()),
    minBalance: eff.minBalance.toString(),
    chainId: eff.chainId,
    source: eff.source,
    isConfigured,
    defaults: {
      contract: GATING_CONFIG.CONTRACT,
      allowedIds: GATING_CONFIG.ALLOWED_IDS.map((b) => b.toString()),
      minBalance: GATING_CONFIG.MIN_BALANCE.toString(),
    },
  };
}

// Validates and persists. Throws on invalid input so the route returns 400 and
// nothing is stored — a bad value must never be saved or break gating.
export async function updateGatingSettings(patch: {
  contract?: string;
  allowedIds?: string | string[];
  minBalance?: string | number;
}): Promise<void> {
  const db = getDb();

  if (patch.contract !== undefined) {
    const c = patch.contract.trim();
    if (!isAddress(c)) {
      throw new Error("Invalid contract address (must be a 40-hex Ethereum address)");
    }
    await db.setSetting(KEY_GATING_CONTRACT, getAddress(c));
  }

  if (patch.allowedIds !== undefined) {
    const raw = Array.isArray(patch.allowedIds)
      ? patch.allowedIds.join(",")
      : patch.allowedIds;
    const ids = parseIdList(raw); // throws on any invalid id
    await db.setSetting(KEY_GATING_IDS, ids.map((b) => b.toString()).join(","));
  }

  if (patch.minBalance !== undefined) {
    let m: bigint;
    try {
      m = BigInt(String(patch.minBalance).trim());
    } catch {
      throw new Error("Invalid min balance (must be a whole number)");
    }
    if (m < 1n) throw new Error("Min balance must be at least 1");
    await db.setSetting(KEY_GATING_MINBAL, m.toString());
  }
}
