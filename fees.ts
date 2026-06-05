// ─────────────────────────────────────────────────────────────────────────────
//  POOLSCOUT FEE CONFIGURATION
//  Edit FEE_RECIPIENT and FEE_BPS here, or override via environment variables.
//  FEE_BPS = basis points. 300 = 3%. Range: 0–1000 (0%–10%).
// ─────────────────────────────────────────────────────────────────────────────

export const FEE_CONFIG = {
  // Your wallet address that receives the protocol fee
  recipient: process.env.NEXT_PUBLIC_FEE_RECIPIENT ?? "0xYourWalletAddressHere",

  // Fee in basis points (1 bp = 0.01%). Default 300 = 3%
  bps: Number(process.env.NEXT_PUBLIC_FEE_BPS ?? 300),

  // Minimum deposit in USD before fee is applied
  minDepositUsd: 10,
} as const;

// Derived helpers
export const feePct = () => FEE_CONFIG.bps / 100;           // e.g. 3
export const feeMultiplier = () => FEE_CONFIG.bps / 10000;  // e.g. 0.03

/** Calculate fee amount from a USD deposit */
export function calcFee(depositUsd: number): {
  feeUsd: number;
  netUsd: number;
  feeBps: number;
  recipient: string;
} {
  const feeUsd = depositUsd * feeMultiplier();
  return {
    feeUsd: parseFloat(feeUsd.toFixed(6)),
    netUsd: parseFloat((depositUsd - feeUsd).toFixed(6)),
    feeBps: FEE_CONFIG.bps,
    recipient: FEE_CONFIG.recipient,
  };
}
