import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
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
        background: { type: ColorType.Solid, color: "#F4F9FF" },
        textColor: "#475569",
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(205, 220, 232, 0.7)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "#2584F5",
          width: 1,
          style: 2,
          labelBackgroundColor: "#0B0F14",
        },
        horzLine: {
          color: "#2584F5",
          width: 1,
          style: 2,
          labelBackgroundColor: "#0B0F14",
        },
      },
      rightPriceScale: { borderColor: "#CDDCE8" },
      timeScale: { borderColor: "#CDDCE8", timeVisible: false },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#0E8F63",
      downColor: "#0B0F14",
      borderVisible: false,
      wickUpColor: "#0E8F63",
      wickDownColor: "#475569",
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
          color: "#2584F5",
          shape: "arrowUp",
          text: `BUY @ ${t.entry_price.toFixed(2)}`,
        });
        if (t.exit_ts && t.exit_price !== null) {
          markers.push({
            time: t.exit_ts.slice(0, 10) as Time,
            position: "aboveBar",
            color: (t.pnl ?? 0) >= 0 ? "#0E8F63" : "#CF3434",
            shape: "arrowDown",
            text: `EXIT (${t.exit_reason ?? "sig"})`,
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
    <div className="q-card overflow-hidden p-3">
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
