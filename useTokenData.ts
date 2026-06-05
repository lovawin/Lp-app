import { useState, useCallback } from "react";
import { fetchTokenData, fetchPoolsForToken, fetchEthPrice, type TokenData, type PoolData } from "@/lib/uniswap";

export interface TokenState {
  token: TokenData | null;
  pools: PoolData[];
  ethPrice: number;
  loading: boolean;
  error: string | null;
}

export function useTokenData() {
  const [state, setState] = useState<TokenState>({
    token: null,
    pools: [],
    ethPrice: 2400,
    loading: false,
    error: null,
  });

  const lookup = useCallback(async (address: string) => {
    if (!address || address.length !== 42) return;
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const [token, pools, ethPrice] = await Promise.all([
        fetchTokenData(address),
        fetchPoolsForToken(address),
        fetchEthPrice(),
      ]);
      setState({ token, pools, ethPrice, loading: false, error: null });
    } catch (e: unknown) {
      setState(s => ({
        ...s,
        loading: false,
        error: e instanceof Error ? e.message : "Failed to fetch token data",
      }));
    }
  }, []);

  return { ...state, lookup };
}
