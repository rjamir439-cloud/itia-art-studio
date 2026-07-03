// On-chain ERC-1155 ownership check via viem (CLAUDE.md §4.2, §7 Token-gating).
// Access is granted if `address` holds >= MIN_BALANCE of at least one allowed id.
// Inputs come from getEffectiveGatingConfig() — the DB override (admin panel)
// first, then the gating/config.ts placeholders. So when the real ITIA contract
// launches, an admin can enter it from the panel with no code change or redeploy.
// The address is supplied by the caller — gated routes MUST pass the SIWE-session
// address, never a client-supplied one (CLAUDE.md §4.2).
import {
  createPublicClient,
  getAddress,
  http,
  isAddress,
  type Address,
  type PublicClient,
} from "viem";
import { mainnet } from "viem/chains";

import {
  getEffectiveGatingConfig,
  type EffectiveGatingConfig,
} from "@/lib/db/settings";

import { GATING_CONFIG } from "./config";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

// Minimal ERC-1155 read ABI — only the balance views we need.
const erc1155Abi = [
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "account", type: "address" },
      { name: "id", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "balanceOfBatch",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "accounts", type: "address[]" },
      { name: "ids", type: "uint256[]" },
    ],
    outputs: [{ name: "", type: "uint256[]" }],
  },
] as const;

// Resolve the chain from config. Phase 1 is Ethereum mainnet only.
function resolveChain(chainId: number) {
  if (chainId === mainnet.id) return mainnet;
  throw new Error(`Unsupported gating chain id: ${chainId}`);
}

let cachedClient: PublicClient | undefined;

function getPublicClient(): PublicClient {
  if (cachedClient) return cachedClient;
  const rpcUrl = process.env.MAINNET_RPC_URL;
  cachedClient = createPublicClient({
    chain: resolveChain(GATING_CONFIG.CHAIN_ID),
    // Use a dedicated RPC (Alchemy/Infura) in production; fall back to viem's
    // default public transport for this chain when MAINNET_RPC_URL is unset.
    transport: rpcUrl ? http(rpcUrl) : http(),
  });
  return cachedClient;
}

// Reads the holder's balance for every allowed id of the effective config.
// Single id → balanceOf; multiple ids → balanceOfBatch in one call.
export async function getAllowedBalances(
  address: Address,
  cfg: EffectiveGatingConfig,
): Promise<{ id: bigint; balance: bigint }[]> {
  const { contract: CONTRACT, allowedIds: ALLOWED_IDS } = cfg;
  if (ALLOWED_IDS.length === 0) return [];

  const client = getPublicClient();
  const contract = getAddress(CONTRACT);

  let raw: readonly bigint[];
  if (ALLOWED_IDS.length === 1) {
    const balance = await client.readContract({
      address: contract,
      abi: erc1155Abi,
      functionName: "balanceOf",
      args: [address, ALLOWED_IDS[0]],
    });
    raw = [balance];
  } else {
    const accounts = ALLOWED_IDS.map(() => address);
    raw = await client.readContract({
      address: contract,
      abi: erc1155Abi,
      functionName: "balanceOfBatch",
      args: [accounts, ALLOWED_IDS],
    });
  }

  return ALLOWED_IDS.map((id, i) => ({ id, balance: raw[i] ?? 0n }));
}

// The gate: true if the address holds >= MIN_BALANCE of any allowed id.
// FAIL-CLOSED: denies (false) whenever the effective config is missing/invalid
// (zero or non-address contract, or no ids), so the door stays locked until a
// valid contract is configured — in the DB (admin) or in gating/config.ts.
export async function checkOwnership(address: string): Promise<boolean> {
  // DEV ONLY bypass for local UI testing. Double-guarded: requires BOTH
  // NODE_ENV === "development" AND DEV_BYPASS_GATING === "true". A production
  // build sets NODE_ENV="production", so this can never fire in production and
  // the fail-closed path below is unchanged. Never set DEV_BYPASS_GATING in prod.
  if (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_BYPASS_GATING === "true"
  ) {
    console.warn(
      "[gating] DEV_BYPASS_GATING active — ownership check bypassed (DEVELOPMENT ONLY).",
    );
    return true;
  }

  const cfg = await getEffectiveGatingConfig();

  if (
    !isAddress(cfg.contract) ||
    cfg.contract === ZERO_ADDRESS ||
    cfg.allowedIds.length === 0
  ) {
    return false;
  }

  let normalized: Address;
  try {
    normalized = getAddress(address);
  } catch {
    return false;
  }

  const balances = await getAllowedBalances(normalized, cfg);
  return balances.some(({ balance }) => balance >= cfg.minBalance);
}
