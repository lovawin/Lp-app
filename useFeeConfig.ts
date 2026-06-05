// ─────────────────────────────────────────────────────────────────────────────
//  useFeeConfig — runtime-adjustable fee settings
//  Persists to localStorage so changes survive refresh.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { FEE_CONFIG } from "@/config/fees";

export interface FeeSettings {
  recipient: string;
  bps: number;       // basis points, e.g. 300 = 3%
  enabled: boolean;
}

const STORAGE_KEY = "poolscout_fee_config";

function loadSettings(): FeeSettings {
  if (typeof window === "undefined") {
    return { recipient: FEE_CONFIG.recipient, bps: FEE_CONFIG.bps, enabled: true };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FeeSettings;
  } catch {}
  return { recipient: FEE_CONFIG.recipient, bps: FEE_CONFIG.bps, enabled: true };
}

export function useFeeConfig() {
  const [settings, setSettings] = useState<FeeSettings>(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  const update = useCallback((patch: Partial<FeeSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const calcFee = useCallback(
    (depositUsd: number) => {
      if (!settings.enabled || settings.bps === 0) {
        return { feeUsd: 0, netUsd: depositUsd, feePct: 0 };
      }
      const feeUsd = depositUsd * (settings.bps / 10000);
      return {
        feeUsd: parseFloat(feeUsd.toFixed(4)),
        netUsd: parseFloat((depositUsd - feeUsd).toFixed(4)),
        feePct: settings.bps / 100,
      };
    },
    [settings]
  );

  return { settings, update, calcFee };
}
