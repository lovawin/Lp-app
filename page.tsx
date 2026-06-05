"use client";
import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useWalletClient, usePublicClient } from "wagmi";
import { parseEther } from "viem";
import dynamic from "next/dynamic";
import { useTokenData } from "@/hooks/useTokenData";
import { useFeeConfig } from "@/hooks/useFeeConfig";
import { deployPosition, priceToTick, TICK_SPACING } from "@/lib/position";
import FeeAdmin from "@/components/FeeAdmin";
import styles from "./page.module.css";

const PriceChart = dynamic(() => import("@/components/PriceChart"), { ssr: false });

const VERSIONS = [
  { v: 2, name: "V2", sub: "Classic AMM", desc: "Full-range liquidity. Simple & reliable. Lower capital efficiency but zero rebalancing." },
  { v: 3, name: "V3", sub: "Concentrated", desc: "Concentrated liquidity in a custom price range. Up to 4000× more capital efficient." },
  { v: 4, name: "V4", sub: "Hooks", desc: "Singleton contract with programmable hooks. Dynamic fees, auto-rebalance, custom logic." },
];

const FEE_TIERS = [
  { bps: 100,   label: "0.01%", desc: "Stablecoins" },
  { bps: 500,   label: "0.05%", desc: "Stable pairs" },
  { bps: 3000,  label: "0.30%", desc: "Most pairs" },
  { bps: 10000, label: "1.00%", desc: "Exotic / volatile" },
];

function generateMockPrices(base: number, count = 48, vol = 0.02) {
  const now = Date.now();
  let p = base * (0.9 + Math.random() * 0.2);
  return Array.from({ length: count }, (_, i) => {
    p *= 1 + (Math.random() - 0.5) * vol;
    p = Math.max(p, base * 0.4);
    return { x: now - (count - i) * 3_600_000, y: parseFloat(p.toFixed(8)) };
  });
}

export default function Home() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  const { token, pools, ethPrice, loading, lookup } = useTokenData();
  const { settings: feeSettings, calcFee } = useFeeConfig();

  const [ca, setCa] = useState("");
  const [version, setVersion] = useState(3);
  const [feeTier, setFeeTier] = useState(3000);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [deposit, setDeposit] = useState("1000");
  const [deploying, setDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);

  const currentPrice = token
    ? parseFloat(token.derivedETH) * ethPrice
    : 2341.18;

  const prices = token?.tokenDayData.length
    ? token.tokenDayData
        .slice()
        .reverse()
        .map((d, i) => ({
          x: Date.now() - (token.tokenDayData.length - i) * 86_400_000,
          y: parseFloat(d.priceUSD),
        }))
    : generateMockPrices(currentPrice);

  const vol30 = token?.tokenDayData.length
    ? (() => {
        const prices = token.tokenDayData.map(d => parseFloat(d.priceUSD));
        const returns = prices.slice(0, -1).map((p, i) => Math.log(p / prices[i + 1]));
        const std = Math.sqrt(returns.reduce((a, r) => a + r * r, 0) / returns.length);
        return (std * 100).toFixed(1);
      })()
    : "18.4";

  function applyOptimal() {
    const spread = parseFloat(vol30) > 30 ? 0.4 : parseFloat(vol30) > 15 ? 0.2 : 0.08;
    setMinPrice((currentPrice * (1 - spread)).toFixed(currentPrice < 1 ? 8 : 4));
    setMaxPrice((currentPrice * (1 + spread)).toFixed(currentPrice < 1 ? 8 : 4));
  }

  const { feeUsd, netUsd, feePct } = calcFee(parseFloat(deposit) || 0);
  const aprBase = { 100: 0.12, 500: 0.28, 3000: 0.44, 10000: 0.61 }[feeTier] ?? 0.28;
  const aprMult = { 2: 1, 3: 3.2, 4: 2.8 }[version] ?? 1;
  const apr = (aprBase * aprMult * 100).toFixed(1);
  const dailyFees = ((parseFloat(deposit) || 0) * aprBase * aprMult / 365).toFixed(2);

  async function handleDeploy() {
    if (!isConnected || !walletClient || !publicClient || !token) return;
    setDeploying(true);
    setDeployResult(null);
    try {
      const mn = parseFloat(minPrice) || currentPrice * 0.85;
      const mx = parseFloat(maxPrice) || currentPrice * 1.15;
      const tickSpacing = TICK_SPACING[feeTier] ?? 60;
      const tickLower = priceToTick(mn, tickSpacing);
      const tickUpper = priceToTick(mx, tickSpacing);
      const ethAmt = parseEther(((parseFloat(deposit) || 0) / ethPrice / 2).toFixed(6));

      const result = await deployPosition(
        walletClient,
        publicClient,
        {
          token0: token.id as `0x${string}`,
          token1: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", // WETH
          feeTier: feeTier as 100 | 500 | 3000 | 10000,
          tickLower,
          tickUpper,
          amount0Desired: ethAmt / 2n,
          amount1Desired: ethAmt / 2n,
          recipient: address!,
        },
        ethAmt
      );
      setDeployResult(`✓ Position minted! Tx: ${result.mintTx.slice(0, 10)}...`);
    } catch (e: unknown) {
      setDeployResult(`Error: ${e instanceof Error ? e.message : "Transaction failed"}`);
    } finally {
      setDeploying(false);
    }
  }

  const bestPool = pools.find(p => Number(p.feeTier) === feeTier) ?? pools[0];

  return (
    <div className={styles.app}>
      {/* ── Topbar ── */}
      <header className={styles.topbar}>
        <div className={styles.logo}>
          <span className={styles.logoDot} />
          POOLSCOUT
        </div>
        <nav className={styles.topnav}>
          <span className={styles.navActive}>Deploy</span>
          <span>My Pools</span>
          <span>Analytics</span>
        </nav>
        <div className={styles.topRight}>
          <button className={styles.adminBtn} onClick={() => setShowAdmin(v => !v)}>
            ⚙ Fee Admin
          </button>
          <ConnectButton accountStatus="address" showBalance={false} />
        </div>
      </header>

      {/* ── Fee Admin Panel ── */}
      {showAdmin && (
        <div className={styles.adminOverlay}>
          <FeeAdmin />
        </div>
      )}

      <div className={styles.main}>
        {/* ── Sidebar ── */}
        <aside className={styles.sidebar}>
          <div className={styles.sectionLabel}>Contract Address</div>
          <div className={styles.caWrap}>
            <input
              className={styles.caInput}
              value={ca}
              onChange={e => setCa(e.target.value)}
              placeholder="0x... paste token CA"
              onKeyDown={e => e.key === "Enter" && lookup(ca)}
            />
            <button className={styles.caBtn} onClick={() => lookup(ca)} disabled={loading}>
              {loading ? "…" : "→"}
            </button>
          </div>

          {token && (
            <div className={styles.tokenCard}>
              <div className={styles.tokenHeader}>
                <div className={styles.tokenIcon}>{token.symbol.slice(0, 2)}</div>
                <div>
                  <div className={styles.tokenName}>{token.symbol}/ETH</div>
                  <div className={styles.tokenAddr}>{token.id.slice(0, 6)}…{token.id.slice(-4)}</div>
                </div>
              </div>
              <div className={styles.statRow}><span>Price</span><span>${currentPrice.toFixed(currentPrice < 1 ? 6 : 2)}</span></div>
              <div className={styles.statRow}><span>TVL</span><span>${parseFloat(token.totalValueLockedUSD).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span></div>
              <div className={styles.statRow}><span>24h Vol</span><span>${parseFloat(token.volumeUSD).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span></div>
              <div className={styles.statRow}><span>30d Volatility</span><span>{vol30}%</span></div>
            </div>
          )}

          <div className={styles.sectionLabel}>Pool Version</div>
          <div className={styles.versionTabs}>
            {VERSIONS.map(({ v, name, sub }) => (
              <button
                key={v}
                className={`${styles.vtab} ${version === v ? styles.vtabActive : ""}`}
                onClick={() => setVersion(v)}
              >
                <span className={styles.vtabName}>{name}</span>
                <span className={styles.vtabSub}>{sub}</span>
              </button>
            ))}
          </div>
          <p className={styles.versionDesc}>{VERSIONS.find(x => x.v === version)?.desc}</p>

          <div className={styles.sectionLabel}>Fee Tier</div>
          <div className={styles.feeTiers}>
            {FEE_TIERS.map(ft => (
              <button
                key={ft.bps}
                className={`${styles.feeTile} ${feeTier === ft.bps ? styles.feeTileActive : ""}`}
                onClick={() => setFeeTier(ft.bps)}
              >
                <span className={styles.feePct}>{ft.label}</span>
                <span className={styles.feeDesc}>{ft.desc}</span>
              </button>
            ))}
          </div>

          <div className={styles.sectionLabel}>Price Range</div>
          <div className={styles.aiHint}>
            <strong>AI:</strong>{" "}
            {parseFloat(vol30) > 30
              ? `High vol (${vol30}%). Wide ±40% range or V2 recommended.`
              : parseFloat(vol30) > 15
              ? `Moderate vol. ±20% range balances fees vs IL risk.`
              : `Low vol. Tight ±8% range maximizes fee capture.`}
          </div>
          <div className={styles.rangeRow}>
            <input className={styles.rangeInput} value={minPrice} onChange={e => setMinPrice(e.target.value)} placeholder="Min price" type="number" />
            <input className={styles.rangeInput} value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="Max price" type="number" />
          </div>
          <button className={styles.optimalBtn} onClick={applyOptimal}>✦ Apply Optimal Range</button>

          <div className={styles.sectionLabel}>Deposit Amount (USD)</div>
          <input className={styles.rangeInput} style={{ width: "100%", marginBottom: 8 }} value={deposit} onChange={e => setDeposit(e.target.value)} placeholder="1000" type="number" />

          {feeSettings.enabled && feeSettings.bps > 0 && (
            <div className={styles.feeSummary}>
              <span>Protocol fee ({feePct.toFixed(2)}%)</span>
              <span className={styles.feeAmt}>−${feeUsd.toFixed(2)}</span>
            </div>
          )}

          {deployResult && (
            <div className={`${styles.deployMsg} ${deployResult.startsWith("✓") ? styles.deployOk : styles.deployErr}`}>
              {deployResult}
            </div>
          )}

          <button
            className={styles.deployBtn}
            onClick={handleDeploy}
            disabled={deploying || !isConnected || !token}
          >
            {deploying ? "Deploying…" : !isConnected ? "Connect Wallet to Deploy" : !token ? "Enter a Token CA First" : `Deploy Position · Net $${netUsd.toFixed(2)}`}
          </button>
        </aside>

        {/* ── Main Content ── */}
        <main className={styles.content}>
          <div className={styles.chartPanel}>
            <div className={styles.chartHeader}>
              <div className={styles.chartMeta}>
                <span className={styles.pairLabel}>{token ? `${token.symbol}/ETH` : "ETH/USDC"}</span>
                <span className={styles.livePrice}>${currentPrice.toFixed(currentPrice < 1 ? 6 : 2)}</span>
              </div>
              {bestPool && (
                <div className={styles.poolStats}>
                  <span>TVL: ${parseFloat(bestPool.totalValueLockedUSD).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  <span>24h Fees: ${parseFloat(bestPool.feesUSD).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              )}
            </div>
            <PriceChart
              prices={prices}
              rangeMin={parseFloat(minPrice) || null}
              rangeMax={parseFloat(maxPrice) || null}
            />
          </div>

          <div className={styles.bottomPanels}>
            {/* Version Comparison */}
            <div className={styles.infoPanel}>
              <div className={styles.panelTitle}>Version Comparison</div>
              <table className={styles.compareTable}>
                <thead>
                  <tr><th></th><th className={styles.v2}>V2</th><th className={styles.v3}>V3</th><th className={styles.v4}>V4</th></tr>
                </thead>
                <tbody>
                  <tr><td>Capital Eff.</td><td className={styles.v2}>1×</td><td className={styles.v3}>4000×</td><td className={styles.v4}>∞</td></tr>
                  <tr><td>Gas Cost</td><td className={styles.v2}>Low</td><td className={styles.v3}>Med</td><td className={styles.v4}>Low</td></tr>
                  <tr><td>Fee Tiers</td><td className={styles.v2}>1</td><td className={styles.v3}>4</td><td className={styles.v4}>Any</td></tr>
                  <tr><td>IL Risk</td><td className={styles.v2} style={{color:"#f59e0b"}}>Med</td><td className={styles.v3} style={{color:"#f87171"}}>High</td><td className={styles.v4} style={{color:"#4ade80"}}>Low</td></tr>
                  <tr><td>Hooks</td><td>✗</td><td>✗</td><td className={styles.v4}>✓</td></tr>
                </tbody>
              </table>
            </div>

            {/* Returns */}
            <div className={styles.infoPanel}>
              <div className={styles.panelTitle}>Estimated Returns</div>
              <div className={styles.statRow}><span>APR (est.)</span><span style={{color:"#f59e0b"}}>{apr}%</span></div>
              <div className={styles.statRow}><span>Daily Fees</span><span style={{color:"#4ade80"}}>${dailyFees}</span></div>
              <div className={styles.statRow}><span>Weekly</span><span style={{color:"#4ade80"}}>${(parseFloat(dailyFees) * 7).toFixed(2)}</span></div>
              <div className={styles.statRow}><span>30d Projection</span><span>${(parseFloat(dailyFees) * 30).toFixed(2)}</span></div>
              <div className={styles.divider} />
              <div className={styles.statRow}><span>Volatility (30d)</span><span>{vol30}%</span></div>
              <div className={styles.statRow}><span>In-Range Prob.</span><span style={{color:"#4ade80"}}>{Math.max(50, 95 - parseFloat(vol30) * 0.8).toFixed(0)}%</span></div>
            </div>

            {/* Fee Breakdown */}
            <div className={styles.infoPanel}>
              <div className={styles.panelTitle}>Fee Breakdown</div>
              <div className={styles.statRow}><span>Deposit</span><span>${parseFloat(deposit || "0").toFixed(2)}</span></div>
              <div className={styles.statRow}>
                <span>Protocol Fee ({feePct.toFixed(2)}%)</span>
                <span style={{color: feeSettings.enabled ? "#f87171" : "#4b5563"}}>
                  {feeSettings.enabled ? `−$${feeUsd.toFixed(2)}` : "Disabled"}
                </span>
              </div>
              <div className={styles.statRow}><span>Net to Pool</span><span style={{color:"#4ade80"}}>${netUsd.toFixed(2)}</span></div>
              <div className={styles.divider} />
              <div className={styles.feeRecipient}>
                <div style={{fontSize:10,color:"#4b5563",marginBottom:4}}>Fee Recipient</div>
                <div style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:10,color:"#818cf8",wordBreak:"break-all"}}>
                  {feeSettings.recipient}
                </div>
              </div>
              <div className={styles.statRow} style={{marginTop:8}}>
                <span>Rate</span>
                <span style={{color:"#818cf8"}}>{feeSettings.bps} bps ({feePct.toFixed(2)}%)</span>
              </div>
              <div className={styles.statRow}>
                <span>Status</span>
                <span style={{color: feeSettings.enabled ? "#4ade80" : "#f87171"}}>
                  {feeSettings.enabled ? "● Active" : "○ Disabled"}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
