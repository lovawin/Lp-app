import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { mainnet, polygon, arbitrum, optimism, base } from "wagmi/chains";

export const wagmiConfig = getDefaultConfig({
  appName: "PoolScout",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "YOUR_WALLETCONNECT_PROJECT_ID",
  chains: [mainnet, arbitrum, base, optimism, polygon],
  ssr: true,
});
