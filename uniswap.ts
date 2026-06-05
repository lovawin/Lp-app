// ─────────────────────────────────────────────────────────────────────────────
//  Uniswap V3 Subgraph queries & token data helpers
// ─────────────────────────────────────────────────────────────────────────────

const SUBGRAPH_URL =
  "https://api.thegraph.com/subgraphs/name/uniswap/uniswap-v3";

export interface TokenData {
  id: string;
  symbol: string;
  name: string;
  decimals: string;
  derivedETH: string;
  totalValueLockedUSD: string;
  volumeUSD: string;
  tokenDayData: { priceUSD: string; date: number }[];
}

export interface PoolData {
  id: string;
  feeTier: string;
  liquidity: string;
  sqrtPrice: string;
  tick: string;
  token0Price: string;
  token1Price: string;
  volumeUSD: string;
  feesUSD: string;
  totalValueLockedUSD: string;
}

const TOKEN_QUERY = `
  query TokenData($address: String!) {
    token(id: $address) {
      id symbol name decimals
      derivedETH totalValueLockedUSD volumeUSD
      tokenDayData(first: 30, orderBy: date, orderDirection: desc) {
        priceUSD date
      }
    }
  }
`;

const POOLS_QUERY = `
  query PoolsForToken($address: String!) {
    pools(
      where: { or: [{ token0: $address }, { token1: $address }] }
      orderBy: totalValueLockedUSD
      orderDirection: desc
      first: 10
    ) {
      id feeTier liquidity sqrtPrice tick
      token0Price token1Price
      volumeUSD feesUSD totalValueLockedUSD
      token0 { symbol } token1 { symbol }
    }
  }
`;

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(SUBGRAPH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0].message);
  return json.data as T;
}

export async function fetchTokenData(address: string): Promise<TokenData | null> {
  try {
    const data = await gql<{ token: TokenData }>(TOKEN_QUERY, {
      address: address.toLowerCase(),
    });
    return data.token ?? null;
  } catch {
    return null;
  }
}

export async function fetchPoolsForToken(address: string): Promise<PoolData[]> {
  try {
    const data = await gql<{ pools: PoolData[] }>(POOLS_QUERY, {
      address: address.toLowerCase(),
    });
    return data.pools ?? [];
  } catch {
    return [];
  }
}

/** Coingecko simple price for ETH (used for USD conversion) */
export async function fetchEthPrice(): Promise<number> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd"
    );
    const json = await res.json();
    return json?.ethereum?.usd ?? 2400;
  } catch {
    return 2400;
  }
}
