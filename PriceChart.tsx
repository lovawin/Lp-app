"use client";
import { useEffect, useRef } from "react";
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  TimeScale,
  Filler,
  Tooltip,
} from "chart.js";
import "chartjs-adapter-date-fns";

Chart.register(LineController, LineElement, PointElement, LinearScale, TimeScale, Filler, Tooltip);

interface PriceChartProps {
  prices: { x: number; y: number }[];
  rangeMin: number | null;
  rangeMax: number | null;
}

export default function PriceChart({ prices, rangeMin, rangeMax }: PriceChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || prices.length === 0) return;
    chartRef.current?.destroy();

    const mn = rangeMin ?? (prices[0]?.y ?? 0) * 0.85;
    const mx = rangeMax ?? (prices[0]?.y ?? 0) * 1.15;

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: {
        datasets: [
          {
            label: "Price",
            data: prices,
            borderColor: "#818cf8",
            borderWidth: 1.5,
            pointRadius: 0,
            tension: 0.3,
            fill: false,
            order: 1,
          },
          {
            label: "Min",
            data: prices.map(d => ({ x: d.x, y: mn })),
            borderColor: "rgba(74,222,128,0.4)",
            borderWidth: 1,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false,
            order: 2,
          },
          {
            label: "Max",
            data: prices.map(d => ({ x: d.x, y: mx })),
            borderColor: "rgba(245,158,11,0.4)",
            borderWidth: 1,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: "-1",
            backgroundColor: "rgba(129,140,248,0.06)",
            order: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: ctx => `$${Number(ctx.parsed.y).toFixed(6)}`,
        }}},
        scales: {
          x: {
            type: "time",
            grid: { color: "#1e2028" },
            ticks: { color: "#4b5563", maxTicksLimit: 6, font: { size: 10 } },
            border: { display: false },
          },
          y: {
            position: "right",
            grid: { color: "#1e2028" },
            ticks: {
              color: "#4b5563",
              maxTicksLimit: 5,
              font: { size: 10 },
              callback: (v: number | string) => {
                const n = Number(v);
                return n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n.toFixed(4)}`;
              },
            },
            border: { display: false },
          },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [prices, rangeMin, rangeMax]);

  return (
    <div style={{ position: "relative", width: "100%", height: "220px" }}>
      <canvas ref={canvasRef} role="img" aria-label="Token price chart with liquidity range overlay" />
    </div>
  );
}
