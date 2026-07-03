// wagmi + RainbowKit config (CLAUDE.md §3 Wallet, §6).
// Ethereum mainnet only. WalletConnect (mobile) uses the public project id from env.
// ssr: true so wagmi hydrates correctly under the App Router.
import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { mainnet } from "wagmi/chains";

export const wagmiConfig = getDefaultConfig({
  appName: "ITIA Art Studio",
  // Public (client-side) WalletConnect project id — required for mobile WalletConnect.
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "",
  chains: [mainnet],
  ssr: true,
});
