import { useEffect, useRef } from "react";
import {
  ColorType,
  createChart,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import type { Candle, RunTrade } from "@/api/client";

interface CandlestickChartProps {
  candles: Candle[];
  trades?: RunTrade[];
  height?: number;
}

export function CandlestickChart({
  candles,
  trades = [],
  height = 380,
}: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const chart = createChart(el, {
      height,
      width: el.clientWidth,
      layout: {
        background: { type: ColorType.Solid, color: "#111622" },
        textColor: "#94A3B8",
      },
      grid: {
        vertLines: { color: "rgba(31, 41, 59, 0.45)" },
        horzLines: { color: "rgba(31, 41, 59, 0.45)" },
      },
      rightPriceScale: { borderColor: "#1F293B" },
      timeScale: { borderColor: "#1F293B", timeVisible: false },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#34D399",
      downColor: "#F43F5E",
      borderVisible: false,
      wickUpColor: "#34D399",
      wickDownColor: "#F43F5E",
    });

    const formatted = candles.map((c) => ({
      time: c.ts.slice(0, 10) as Time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
    series.setData(formatted);

    if (trades.length > 0) {
      const markers: SeriesMarker<Time>[] = [];
      for (const t of trades) {
        markers.push({
          time: t.entry_ts.slice(0, 10) as Time,
          position: "belowBar",
          color: "#34D399",
          shape: "arrowUp",
          text: `BUY @ ${t.entry_price.toFixed(2)}`,
        });
        if (t.exit_ts && t.exit_price !== null) {
          markers.push({
            time: t.exit_ts.slice(0, 10) as Time,
            position: "aboveBar",
            color: (t.pnl ?? 0) >= 0 ? "#38BDF8" : "#F43F5E",
            shape: "arrowDown",
            text: `SELL (${t.exit_reason ?? "sig"})`,
          });
        }
      }
      markers.sort((a, b) => String(a.time).localeCompare(String(b.time)));
      series.setMarkers(markers);
    }

    chart.timeScale().fitContent();

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [candles, trades, height]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface p-2">
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
