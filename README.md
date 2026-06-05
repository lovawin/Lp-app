# PoolScout — Liquidity Pool Manager

TradingView-style DeFi app for deploying Uniswap V2/V3/V4 liquidity positions with AI range optimization and a built-in protocol fee system.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set up environment
cp .env.local.example .env.local
# Edit .env.local — fill in your wallet address and WalletConnect project ID

# 3. Run dev server
npm run dev
# Open http://localhost:3000
```

---

## Fee System

### Static config (`.env.local`)
```
NEXT_PUBLIC_FEE_RECIPIENT=0xYourWalletAddress
NEXT_PUBLIC_FEE_BPS=300   # 300 = 3%
```

### Dynamic config (runtime)
Click **⚙ Fee Admin** in the top bar to:
- Change the recipient address
- Adjust the rate with a slider (0–10%, in 1bp steps)
- Enable/disable collection instantly
- See a live preview of fees on any deposit amount

Changes are saved to `localStorage` and survive page refreshes.

### How fees are collected
When a user clicks **Deploy Position**, the app:
1. Approves token0 & token1 to the Uniswap NonfungiblePositionManager
2. Sends the protocol fee (in ETH) to your `FEE_RECIPIENT` address
3. Calls `NPM.mint()` to open the LP position

Fee is calculated as: `depositAmountETH × (feeBps / 10000)`

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect project ID | required |
| `NEXT_PUBLIC_FEE_RECIPIENT` | Your fee wallet address | required |
| `NEXT_PUBLIC_FEE_BPS` | Fee in basis points (300 = 3%) | `300` |

Get a free WalletConnect project ID at https://cloud.walletconnect.com

---

## Stack

- **Next.js 14** (App Router)
- **wagmi v2 + RainbowKit** — wallet connection (MetaMask, Coinbase, WalletConnect, etc.)
- **viem** — contract interactions
- **Uniswap V3 SDK** — tick math, price calculations
- **The Graph** — live pool & token data
- **Chart.js** — price + range chart
- **Coingecko API** — ETH price feed

---

## Supported Chains

Mainnet, Arbitrum, Base, Optimism, Polygon.
Add more in `src/config/wagmi.ts`.

---

## Deployment (Vercel)

```bash
npm i -g vercel
vercel
# Set env vars in the Vercel dashboard under Settings → Environment Variables
```

---

## Key Files

```
src/
  config/
    fees.ts          ← Fee recipient address + rate (edit this first)
    wagmi.ts         ← Chain & WalletConnect config
  lib/
    uniswap.ts       ← Subgraph queries (token data, pools)
    position.ts      ← V3 mint + fee transfer logic
  hooks/
    useTokenData.ts  ← Token lookup hook
    useFeeConfig.ts  ← Dynamic fee settings (localStorage)
  components/
    FeeAdmin.tsx     ← Admin panel UI
    PriceChart.tsx   ← Chart.js price chart
  app/
    page.tsx         ← Main app page
    layout.tsx       ← Providers (wagmi, RainbowKit, React Query)
```
