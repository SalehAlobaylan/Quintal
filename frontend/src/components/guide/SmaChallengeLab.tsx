import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, FlaskConical, RotateCcw } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";

interface SmaChallengeLabProps {
  isAr: boolean;
  onInteract?: () => void;
}

function generateSeries(kind: "trending" | "chop"): number[] {
  const n = 90;
  const out: number[] = [];
  let px = 30;
  for (let i = 0; i < n; i++) {
    if (kind === "trending") {
      const drift = i < 20 ? -0.05 : i < 65 ? 0.16 : -0.06;
      const wave = Math.sin(i * 0.35) * 0.45;
      px = Math.max(24, px + drift + wave * 0.25);
    } else {
      // Sideways chop where overly fast SMAs whipsaw repeatedly
      px = 31 + Math.sin(i * 0.55) * 1.9 + Math.cos(i * 1.1) * 0.7;
    }
    out.push(Number(px.toFixed(2)));
  }
  return out;
}

function rollingSma(arr: number[], w: number): Array<number | null> {
  return arr.map((_, i) => {
    if (i < w - 1) return null;
    let sum = 0;
    for (let k = i - w + 1; k <= i; k++) sum += arr[k];
    return sum / w;
  });
}

export function SmaChallengeLab({ isAr, onInteract }: SmaChallengeLabProps) {
  const { setActiveMode, setActiveTicker } = useWorkspace();
  const [marketType, setMarketType] = useState<"trending" | "chop">("trending");
  const [fast, setFast] = useState(5);
  const [slow, setSlow] = useState(20);

  const sim = useMemo(() => {
    const prices = generateSeries(marketType);
    const fSma = rollingSma(prices, fast);
    const sSma = rollingSma(prices, Math.max(fast + 4, slow));

    let inPos = false;
    let entryPx = 0;
    let equity = 100;
    let trades = 0;
    let whipsaws = 0;
    const signals: Array<{ idx: number; kind: "buy" | "sell"; px: number }> = [];
    const dailyRets: number[] = [];

    for (let i = 1; i < prices.length; i++) {
      const f = fSma[i];
      const s = sSma[i];
      const prevF = fSma[i - 1];
      const prevS = sSma[i - 1];

      const barRet = inPos ? (prices[i] - prices[i - 1]) / prices[i - 1] : 0;
      equity *= 1 + barRet;
      dailyRets.push(barRet);

      if (f !== null && s !== null && prevF !== null && prevS !== null) {
        if (!inPos && prevF <= prevS && f > s) {
          inPos = true;
          entryPx = prices[i];
          trades += 1;
          signals.push({ idx: i, kind: "buy", px: prices[i] });
        } else if (inPos && prevF >= prevS && f < s) {
          inPos = false;
          if (prices[i] < entryPx) whipsaws += 1;
          signals.push({ idx: i, kind: "sell", px: prices[i] });
        }
      }
    }

    const totalRetPct = Number((equity - 100).toFixed(2));
    const mean = dailyRets.reduce((a, b) => a + b, 0) / Math.max(1, dailyRets.length);
    const variance =
      dailyRets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, dailyRets.length);
    const std = Math.sqrt(variance);
    const sharpe = std > 0.0001 ? Number(((mean / std) * Math.sqrt(252)).toFixed(2)) : 0;

    return { prices, fSma, sSma, signals, totalRetPct, sharpe, trades, whipsaws };
  }, [marketType, fast, slow]);

  const minPx = Math.min(...sim.prices) - 0.8;
  const maxPx = Math.max(...sim.prices) + 0.8;
  const toX = (i: number) => 22 + (i / (sim.prices.length - 1)) * 436;
  const toY = (p: number) => 176 - ((p - minPx) / Math.max(0.1, maxPx - minPx)) * 150;

  const linePath = (arr: Array<number | null>) => {
    let d = "";
    arr.forEach((v, i) => {
      if (v === null) return;
      d += `${d === "" ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)} `;
    });
    return d;
  };

  const goalMet = marketType === "trending" && sim.sharpe >= 1.4;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="q-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="q-eyebrow">
            {isAr
              ? "المحطة 05 // تحدي استراتيجية SMA (السوق الصاعد مقابل السوق العرضي)"
              : "STATION 05 // SMA CROSSOVER & WHIPSAW MINI-CHALLENGE"}
          </span>
          <h2 className="mt-1 text-lg font-bold text-q-obsidian">
            {isAr
              ? "اكتشف بيدك لماذا تنجح المتوسطات في الاتجاه وتخسر في السوق العرضي"
              : "Discover Firsthand Why Trend Rules Shine in Trends and Whipsaw in Chop"}
          </h2>
        </div>

        <div className="flex rounded-full border border-q-slate bg-q-canvas p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMarketType("trending");
              onInteract?.();
            }}
            className={`rounded-full px-3 py-1 font-medium transition ${
              marketType === "trending" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
            }`}
          >
            {isAr ? "سوق صاعد واضح" : "Trending Market"}
          </button>
          <button
            type="button"
            onClick={() => {
              setMarketType("chop");
              onInteract?.();
            }}
            className={`rounded-full px-3 py-1 font-medium transition ${
              marketType === "chop" ? "bg-q-warning text-white" : "text-q-inkSecondary"
            }`}
          >
            {isAr ? "سوق عرضي متذبذب" : "Sideways Chop"}
          </button>
        </div>
      </div>

      {/* Action-Gated Challenge Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs ${
          goalMet
            ? "border-q-positive/40 bg-q-positiveBg text-q-positive"
            : "border-q-azure/30 bg-q-subtle/80 text-q-obsidian"
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className={`h-4 w-4 ${goalMet ? "text-q-positive" : "text-q-azure"}`} />
          <span>
            {goalMet
              ? isAr
                ? `أحسنت! حققت التحدي بنسبة شارب ${sim.sharpe} (أعلى من 1.40) وعائد ${sim.totalRetPct >= 0 ? "+" : ""}${sim.totalRetPct}%.`
                : `Mission complete! You hit Sharpe ${sim.sharpe} (> 1.40) with ${sim.totalRetPct >= 0 ? "+" : ""}${sim.totalRetPct}% return.`
              : isAr
                ? "تحدّي عملي: في «السوق الصاعد» حرّك منزلقَي Fast وSlow SMA حتى تتجاوز نسبة شارب 1.40 بأقل إشارات كاذبة — ثم بدّل إلى «سوق عرضي» لترى الفرق!"
                : "Mission: In Trending Market, tune Fast & Slow SMA until Sharpe > 1.40 — then switch to Sideways Chop to see whipsaws!"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setFast(5);
            setSlow(20);
          }}
          className="inline-flex items-center gap-1 rounded-full bg-q-surface px-2.5 py-1 text-[11px] font-medium text-q-obsidian shadow-sm hover:bg-q-canvas"
        >
          <RotateCcw className="h-3 w-3" />
          {isAr ? "إعادة ضبط" : "Reset"}
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Live SVG Price + Fast/Slow SMA + Buy/Sell Signals */}
        <div className="lg:col-span-8">
          <div dir="ltr" className="rounded-2xl border border-q-slate bg-gradient-to-b from-q-canvas/90 to-q-surface p-3">
            <svg viewBox="0 0 480 194" style={{ direction: "ltr" }} className="h-52 w-full select-none">
              <path
                d={linePath(sim.prices)}
                fill="none"
                stroke="#0B0F14"
                strokeWidth="1.6"
                opacity="0.45"
              />
              <path d={linePath(sim.fSma)} fill="none" stroke="#2584F5" strokeWidth="2.2" />
              <path d={linePath(sim.sSma)} fill="none" stroke="#D97706" strokeWidth="2" strokeDasharray="4 3" />

              {sim.signals.map((sig, idx) => (
                <g key={idx}>
                  <circle
                    cx={toX(sig.idx)}
                    cy={toY(sig.px)}
                    r="4.5"
                    fill={sig.kind === "buy" ? "#0E8F63" : "#CF3434"}
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                </g>
              ))}

              {/* Compact Legend */}
              <g fontSize="9" fontFamily="IBM Plex Mono">
                <circle cx="30" cy="14" r="3.5" fill="#2584F5" />
                <text x="38" y="17" className="fill-q-obsidian">Fast SMA({fast})</text>
                <circle cx="132" cy="14" r="3.5" fill="#D97706" />
                <text x="140" y="17" className="fill-q-obsidian">Slow SMA({Math.max(fast + 4, slow)})</text>
                <circle cx="248" cy="14" r="3.5" fill="#0E8F63" />
                <text x="256" y="17" className="fill-q-positive">Buy</text>
                <circle cx="294" cy="14" r="3.5" fill="#CF3434" />
                <text x="302" y="17" className="fill-q-negative">Sell</text>
              </g>
            </svg>
          </div>
        </div>

        {/* Sliders + Telemetry + Jump to Real Studio */}
        <div className="flex flex-col justify-between space-y-3 lg:col-span-4">
          <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-q-inkSecondary">{isAr ? "المتوسط السريع (Fast)" : "Fast SMA"}</span>
                <span className="font-mono font-bold text-q-azureDeep">{fast}</span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={3}
                max={25}
                step={1}
                value={fast}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setFast(v);
                  if (slow < v + 5) setSlow(v + 5);
                  onInteract?.();
                }}
                className="w-full accent-[#2584F5]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-q-inkSecondary">{isAr ? "المتوسط البطيء (Slow)" : "Slow SMA"}</span>
                <span className="font-mono font-bold text-q-warning">{Math.max(fast + 4, slow)}</span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={10}
                max={55}
                step={1}
                value={Math.max(fast + 4, slow)}
                onChange={(e) => {
                  setSlow(Number(e.target.value));
                  onInteract?.();
                }}
                className="w-full accent-[#D97706]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-q-slate pt-3 text-center">
              <div className="rounded-xl bg-q-surface p-2">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "العائد" : "Return"}</div>
                <div
                  dir="ltr"
                  className={`font-mono text-xs font-bold ${
                    sim.totalRetPct >= 0 ? "text-q-positive" : "text-q-negative"
                  }`}
                >
                  {sim.totalRetPct >= 0 ? "+" : ""}
                  {sim.totalRetPct}%
                </div>
              </div>
              <div className="rounded-xl bg-q-surface p-2">
                <div className="text-[10px] text-q-inkMuted">Sharpe</div>
                <div dir="ltr" className="font-mono text-xs font-bold text-q-obsidian">
                  {sim.sharpe}
                </div>
              </div>
              <div className="rounded-xl bg-q-surface p-2">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "كاذبة" : "Whipsaws"}</div>
                <div dir="ltr" className="font-mono text-xs font-bold text-q-warning">
                  {sim.whipsaws}/{sim.trades}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTicker("2222.SR");
              setActiveMode("studio");
            }}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-q-obsidian py-2.5 text-xs font-semibold text-q-surface transition hover:bg-q-azure"
          >
            <FlaskConical className="h-3.5 w-3.5 text-q-powder" />
            <span>{isAr ? "طبّق ذلك الآن في الاستوديو الحقيقي" : "Apply Now in Live Research Studio"}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
