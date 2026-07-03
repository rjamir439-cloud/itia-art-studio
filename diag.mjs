process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID = "test";
try {
  const { getDefaultConfig } = await import("@rainbow-me/rainbowkit");
  const { mainnet } = await import("wagmi/chains");
  const cfg = getDefaultConfig({
    appName: "ITIA Art Studio",
    projectId: "test",
    chains: [mainnet],
    ssr: true,
  });
  console.log("OK config created, chains:", cfg.chains?.length);
} catch (e) {
  console.error("THREW:", e && e.stack ? e.stack : e);
}
