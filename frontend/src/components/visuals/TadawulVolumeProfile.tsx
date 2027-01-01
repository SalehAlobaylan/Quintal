import { useMemo } from "react";
import type { Candle } from "@/api/client";

interface TadawulVolumeProfileProps {
  candles: Candle[];
  ticker: string;
  isAr: boolean;
}

/**
 * Saudi Exchange (Tadawul) official tiered tick-size rules:
 * <25: 0.01 | 25-49.98: 0.02 | 50-99.95: 0.05 | 100-249.90: 0.10 | 250-499.80: 0.20 | >=500: 0.50 SAR
 */
function getTadawulTickSize(price: number): number {
  if (price < 25) return 0.01;
  if (price < 50) return 0.02;
  if (price < 100) return 0.05;
  if (price < 250) return 0.1;
  if (price < 500) return 0.2;
  return 0.5;
}

export function TadawulVolumeProfile({ candles, ticker, isAr }: TadawulVolumeProfileProps) {
  const profile = useMemo(() => {
    if (candles.length === 0) return null;
    const minP = Math.min(...candles.map((c) => c.low));
    const maxP = Math.max(...candles.map((c) => c.high));
    const midP = (minP + maxP) / 2;
    const tick = getTadawulTickSize(midP);
    const numBins = 14;
    const rawStep = Math.max(tick, (maxP - minP) / numBins);
    const step = Math.max(tick, Math.round(rawStep / tick) * tick);

    const bins = Array.from({ length: numBins }, (_, i) => {
      const low = minP + i * step;
      const high = low + step;
      return { price: Number(((low + high) / 2).toFixed(2)), low, high, volume: 0 };
    });

    for (const c of candles) {
      const idx = Math.min(
        numBins - 1,
        Math.max(0, Math.floor((c.close - minP) / Math.max(0.0001, step)))
      );
      bins[idx].volume += c.volume;
    }

    const totalVol = bins.reduce((s, b) => s + b.volume, 0) || 1;
    let pocIdx = 0;
    for (let i = 1; i < bins.length; i++) {
      if (bins[i].volume > bins[pocIdx].volume) pocIdx = i;
    }

    // 70% Value Area expansion around POC
    let vaVol = bins[pocIdx].volume;
    let lowIdx = pocIdx;
    let highIdx = pocIdx;
    while (vaVol / totalVol < 0.7 && (lowIdx > 0 || highIdx < bins.length - 1)) {
      const nextLow = lowIdx > 0 ? bins[lowIdx - 1].volume : -1;
      const nextHigh = highIdx < bins.length - 1 ? bins[highIdx + 1].volume : -1;
      if (nextHigh >= nextLow && highIdx < bins.length - 1) {
        highIdx++;
        vaVol += bins[highIdx].volume;
      } else if (lowIdx > 0) {
        lowIdx--;
        vaVol += bins[lowIdx].volume;
      } else {
        break;
      }
    }

    const maxBinVol = Math.max(...bins.map((b) => b.volume), 1);
    return {
      bins: [...bins].reverse(), // Highest price at top
      pocPrice: bins[pocIdx].price,
      vah: bins[highIdx].price,
      val: bins[lowIdx].price,
      tick,
      maxBinVol,
    };
  }, [candles]);

  if (!profile) return null;

  return (
    <div className="q-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="q-eyebrow">
            {isAr ? "ملف السيولة عند السعر بدقة تداول" : "TADAWUL-AWARE VOLUME PROFILE"}
          </span>
          <p className="mt-0.5 font-mono text-[10px] text-q-inkMuted" dir="ltr">
            {ticker} · Tick {profile.tick.toFixed(2)} SAR · 70% Value Area
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]" dir="ltr">
          <span className="rounded-full bg-q-subtle px-2 py-0.5 font-semibold text-q-azureDeep">
            POC {profile.pocPrice.toFixed(2)}
          </span>
          <span className="rounded-full bg-q-canvas px-2 py-0.5 text-q-inkSecondary">
            VAH {profile.vah.toFixed(2)}
          </span>
          <span className="rounded-full bg-q-canvas px-2 py-0.5 text-q-inkSecondary">
            VAL {profile.val.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="space-y-1" dir="ltr">
        {profile.bins.map((b) => {
          const pct = Math.max(4, Math.round((b.volume / profile.maxBinVol) * 100));
          const isPoc = b.price === profile.pocPrice;
          const inVa = b.price >= profile.val && b.price <= profile.vah;
          return (
            <div key={b.price} className="flex items-center gap-2 font-mono text-[10px]">
              <span
                className={`w-14 text-end tabular-nums ${
                  isPoc ? "font-bold text-q-azureDeep" : "text-q-inkSecondary"
                }`}
              >
                {b.price.toFixed(2)}
              </span>
              <div className="h-3.5 flex-1 overflow-hidden rounded-sm bg-q-canvas">
                <div
                  className={`h-full rounded-sm transition-all ${
                    isPoc
                      ? "bg-q-azure"
                      : inVa
                        ? "bg-q-obsidian/85"
                        : "bg-q-powder"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-10 text-end text-[9.5px] text-q-inkMuted tabular-nums">
                {(b.volume / 1e6).toFixed(1)}M
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
