// ─────────────────────────────────────────────────────────────────────────────
//  Uniswap V3 NonfungiblePositionManager — mint position
//  Includes protocol fee transfer to FEE_CONFIG.recipient
// ─────────────────────────────────────────────────────────────────────────────

import {
  encodeFunctionData,
  parseUnits,
  type Address,
  type WalletClient,
  type PublicClient,
} from "viem";
import { FEE_CONFIG, feeMultiplier } from "@/config/fees";

// Uniswap V3 NonfungiblePositionManager (mainnet + most L2s)
export const NPM_ADDRESS = "0xC36442b4a4522E871399CD717aBDD847Ab11FE88" as Address;

// Minimal ABI for mint
const NPM_ABI = [
  {
    name: "mint",
    type: "function",
    stateMutability: "payable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "token0", type: "address" },
          { name: "token1", type: "address" },
          { name: "fee", type: "uint24" },
          { name: "tickLower", type: "int24" },
          { name: "tickUpper", type: "int24" },
          { name: "amount0Desired", type: "uint256" },
          { name: "amount1Desired", type: "uint256" },
          { name: "amount0Min", type: "uint256" },
          { name: "amount1Min", type: "uint256" },
          { name: "recipient", type: "address" },
          { name: "deadline", type: "uint256" },
        ],
      },
    ],
    outputs: [
      { name: "tokenId", type: "uint256" },
      { name: "liquidity", type: "uint128" },
      { name: "amount0", type: "uint256" },
      { name: "amount1", type: "uint256" },
    ],
  },
] as const;

// ERC20 approve ABI
const ERC20_ABI = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export interface MintParams {
  token0: Address;
  token1: Address;
  feeTier: 100 | 500 | 3000 | 10000;
  tickLower: number;
  tickUpper: number;
  amount0Desired: bigint;
  amount1Desired: bigint;
  recipient: Address;
  slippageBps?: number; // default 50 = 0.5%
}

export interface DeployResult {
  approveTx0?: `0x${string}`;
  approveTx1?: `0x${string}`;
  feeTx?: `0x${string}`;
  mintTx: `0x${string}`;
}

/**
 * Full deploy flow:
 * 1. Approve token0 & token1 to NPM
 * 2. Send protocol fee (ETH) to FEE_CONFIG.recipient
 * 3. Call NPM.mint()
 */
export async function deployPosition(
  walletClient: WalletClient,
  publicClient: PublicClient,
  params: MintParams,
  ethValueWei: bigint // total ETH value of position for fee calc
): Promise<DeployResult> {
  const account = walletClient.account!;
  const result: Partial<DeployResult> = {};

  // ── 1. Approve token0
  result.approveTx0 = await walletClient.writeContract({
    address: params.token0,
    abi: ERC20_ABI,
    functionName: "approve",
    args: [NPM_ADDRESS, params.amount0Desired],
    account,
    chain: walletClient.chain!,
  });
  await publicClient.waitForTransactionReceipt({ hash: result.approveTx0 });

  // ── 2. Approve token1
  result.approveTx1 = await walletClient.writeContract({
    address: params.token1,
    abi: ERC20_ABI,
    functionName: "approve",
    args: [NPM_ADDRESS, params.amount1Desired],
    account,
    chain: walletClient.chain!,
  });
  await publicClient.waitForTransactionReceipt({ hash: result.approveTx1 });

  // ── 3. Protocol fee transfer (ETH)
  const feeWei = BigInt(Math.floor(Number(ethValueWei) * feeMultiplier()));
  if (feeWei > 0n && FEE_CONFIG.recipient !== "0xYourWalletAddressHere") {
    result.feeTx = await walletClient.sendTransaction({
      to: FEE_CONFIG.recipient as Address,
      value: feeWei,
      account,
      chain: walletClient.chain!,
    });
    await publicClient.waitForTransactionReceipt({ hash: result.feeTx });
  }

  // ── 4. Mint position
  const slippage = params.slippageBps ?? 50;
  const min0 = (params.amount0Desired * BigInt(10000 - slippage)) / 10000n;
  const min1 = (params.amount1Desired * BigInt(10000 - slippage)) / 10000n;
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200); // 20 min

  result.mintTx = await walletClient.writeContract({
    address: NPM_ADDRESS,
    abi: NPM_ABI,
    functionName: "mint",
    args: [
      {
        token0: params.token0,
        token1: params.token1,
        fee: params.feeTier,
        tickLower: params.tickLower,
        tickUpper: params.tickUpper,
        amount0Desired: params.amount0Desired,
        amount1Desired: params.amount1Desired,
        amount0Min: min0,
        amount1Min: min1,
        recipient: params.recipient,
        deadline,
      },
    ],
    account,
    chain: walletClient.chain!,
  });

  return result as DeployResult;
}

/** Convert a price to the nearest valid V3 tick */
export function priceToTick(price: number, tickSpacing: number): number {
  const tick = Math.floor(Math.log(price) / Math.log(1.0001));
  return Math.round(tick / tickSpacing) * tickSpacing;
}

/** Fee tier → tick spacing */
export const TICK_SPACING: Record<number, number> = {
  100: 1,
  500: 10,
  3000: 60,
  10000: 200,
};
