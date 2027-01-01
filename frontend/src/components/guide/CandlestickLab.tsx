import { useState } from "react";
import { Sparkles } from "lucide-react";

interface CandlestickLabProps {
  isAr: boolean;
  onInteract?: () => void;
}

export function CandlestickLab({ isAr, onInteract }: CandlestickLabProps) {
  const [openPx, setOpenPx] = useState(32.8);
  const [closePx, setClosePx] = useState(33.9);
  const [highPx, setHighPx] = useState(34.3);
  const [lowPx, setLowPx] = useState(32.4);

  const safeHigh = Math.max(highPx, openPx, closePx);
  const safeLow = Math.min(lowPx, openPx, closePx);
  const isBull = closePx >= openPx;
  const bodySize = Math.abs(closePx - openPx);
  const totalRange = Math.max(0.05, safeHigh - safeLow);
  const bodyPct = Math.round((bodySize / totalRange) * 100);
  const upperWick = Number((safeHigh - Math.max(openPx, closePx)).toFixed(2));
  const lowerWick = Number((Math.min(openPx, closePx) - safeLow).toFixed(2));

  const minScale = 30;
  const maxScale = 36;
  const toY = (p: number) => 176 - ((p - minScale) / (maxScale - minScale)) * 150;

  const patternSummary = (() => {
    if (bodyPct <= 14) {
      return isAr
        ? "شمعة «دوجي» (حيرة وتوازن): الافتتاح والإغلاق متقاربان جدًا، ما يعني تعادل القوى بين المشترين والبائعين."
        : "Doji (Indecision): Open and Close are nearly equal — buyers and sellers finished in a stalemate.";
    }
    if (lowerWick > bodySize * 1.4 && upperWick < bodySize * 0.6) {
      return isAr
        ? "ذيل سفلي طويل (مطرقة / رفض هبوط): حاول البائعون الضغط للأسفل، لكن المشترين امتصّوا البيع ورفعوا الإغلاق."
        : "Long lower wick (Hammer / Rejection): Sellers pushed price down, but buyers stepped in aggressively.";
    }
    if (isBull) {
      return isAr
        ? `شمعة صاعدة خضراء (+${((closePx / openPx - 1) * 100).toFixed(2)}%): سيطر المشترون على الجلسة وأغلقوا أعلى من الافتتاح.`
        : `Bullish green candle (+${((closePx / openPx - 1) * 100).toFixed(2)}%): Buyers controlled the session and closed above open.`;
    }
    return isAr
      ? `شمعة هابطة حمراء (${((closePx / openPx - 1) * 100).toFixed(2)}%): ضغط البيع غلب خلال الجلسة وأغلق السعر دون الافتتاح.`
      : `Bearish red candle (${((closePx / openPx - 1) * 100).toFixed(2)}%): Selling pressure dominated and pushed the close below open.`;
  })();

  const applyPreset = (o: number, h: number, l: number, c: number) => {
    setOpenPx(o);
    setHighPx(h);
    setLowPx(l);
    setClosePx(c);
    onInteract?.();
  };

  // Simulated intraday path matching O -> Low/High -> C
  const intradayPath = isBull
    ? `M 24 ${toY(openPx)} Q 58 ${toY(safeLow) + 4} 84 ${toY(safeLow)} T 144 ${toY(safeHigh)} L 178 ${toY(closePx)}`
    : `M 24 ${toY(openPx)} Q 58 ${toY(safeHigh) - 4} 84 ${toY(safeHigh)} T 144 ${toY(safeLow)} L 178 ${toY(closePx)}`;

  const candleTop = toY(Math.max(openPx, closePx));
  const candleBottom = toY(Math.min(openPx, closePx));
  const candleHeight = Math.max(4, candleBottom - candleTop);
  const color = isBull ? "#0E8F63" : "#CF3434";

  return (
    <div className="q-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="q-eyebrow">
            {isAr
              ? "المحطة 02 // تشريح الشمعة اليابانية باليد"
              : "STATION 02 // INTERACTIVE OHLC CANDLESTICK DISSECTOR"}
          </span>
          <h2 className="mt-1 text-lg font-bold text-q-obsidian">
            {isAr
              ? "حرّك أسعار الجلسة وشاهد كيف تُبنى الشمعة لحظيًا"
              : "Drag Session Prices and Watch the Candlestick Morph Live"}
          </h2>
        </div>

        {/* Instant Pattern Presets */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { lblAr: "صاعدة قوية", lblEn: "Strong Bull", vals: [32.2, 34.8, 32.0, 34.6] as const },
            { lblAr: "مطرقة (رفض هبوط)", lblEn: "Hammer", vals: [33.8, 34.2, 31.2, 34.0] as const },
            { lblAr: "دوجي (حيرة)", lblEn: "Doji", vals: [33.1, 34.7, 31.5, 33.15] as const },
            { lblAr: "هابطة بيعية", lblEn: "Bearish", vals: [34.4, 34.7, 31.8, 32.1] as const },
          ].map((p) => (
            <button
              key={p.lblEn}
              type="button"
              onClick={() => applyPreset(p.vals[0], p.vals[1], p.vals[2], p.vals[3])}
              className="rounded-full border border-q-slate bg-q-canvas px-3 py-1 text-[11px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
            >
              {isAr ? p.lblAr : p.lblEn}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Interactive Dual SVG: Intraday Path -> Live Candlestick */}
        <div className="lg:col-span-7">
          <div dir="ltr" className="rounded-2xl border border-q-slate bg-gradient-to-b from-q-canvas/90 to-q-surface p-3">
            <svg viewBox="0 0 420 200" style={{ direction: "ltr" }} className="h-52 w-full select-none">
              {/* Price grid */}
              {[31, 32, 33, 34, 35].map((lvl) => (
                <g key={lvl}>
                  <line x1="20" y1={toY(lvl)} x2="395" y2={toY(lvl)} stroke="#DCE7F2" strokeDasharray="3 4" />
                  <text x="14" y={toY(lvl) + 3} textAnchor="end" className="fill-q-inkMuted font-mono text-[8.5px]">
                    {lvl}
                  </text>
                </g>
              ))}

              {/* Left Panel: Intraday Price Journey */}
              <text x="100" y="16" textAnchor="middle" className="fill-q-inkSecondary font-mono text-[9px] font-semibold">
                INTRADAY PATH (10:00 → 15:00)
              </text>
              <path
                d={intradayPath}
                fill="none"
                stroke="#2584F5"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="24" cy={toY(openPx)} r="3.5" fill="#0B0F14" />
              <circle cx="178" cy={toY(closePx)} r="4" fill={color} />

              {/* Divider Arrow */}
              <line x1="205" y1="24" x2="205" y2="180" stroke="#CDDCE8" strokeDasharray="4 4" />
              <text x="228" y="104" textAnchor="middle" className="fill-q-azure font-mono text-[14px] font-bold">
                →
              </text>

              {/* Right Panel: Resulting Candlestick */}
              <text x="312" y="16" textAnchor="middle" className="fill-q-obsidian font-mono text-[9px] font-semibold">
                RESULTING CANDLE
              </text>
              {/* Wick */}
              <line
                x1="312"
                y1={toY(safeHigh)}
                x2="312"
                y2={toY(safeLow)}
                stroke={color}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              {/* Body */}
              <rect
                x="292"
                y={candleTop}
                width="40"
                height={candleHeight}
                rx="5"
                fill={color}
              />

              {/* Direct Callout Labels */}
              <text x="342" y={toY(safeHigh) + 3} className="fill-q-inkSecondary font-mono text-[9px]">
                High {safeHigh.toFixed(2)}
              </text>
              <text x="342" y={toY(safeLow) + 3} className="fill-q-inkSecondary font-mono text-[9px]">
                Low {safeLow.toFixed(2)}
              </text>
              <text x="284" y={toY(openPx) + 3} textAnchor="end" className="fill-q-obsidian font-mono text-[9px] font-semibold">
                O {openPx.toFixed(2)}
              </text>
              <text x="284" y={toY(closePx) + 3} textAnchor="end" fill={color} className="font-mono text-[9px] font-bold">
                C {closePx.toFixed(2)}
              </text>
            </svg>
          </div>
        </div>

        {/* Sliders + Live Reading */}
        <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
          <div className="space-y-2.5 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
            {[
              {
                labelAr: "سعر الافتتاح (Open)",
                labelEn: "Open Price",
                val: openPx,
                set: (v: number) => {
                  setOpenPx(v);
                  if (v > highPx) setHighPx(v);
                  if (v < lowPx) setLowPx(v);
                  onInteract?.();
                },
                accent: "accent-[#0B0F14]",
              },
              {
                labelAr: "سعر الإغلاق (Close)",
                labelEn: "Close Price",
                val: closePx,
                set: (v: number) => {
                  setClosePx(v);
                  if (v > highPx) setHighPx(v);
                  if (v < lowPx) setLowPx(v);
                  onInteract?.();
                },
                accent: isBull ? "accent-[#0E8F63]" : "accent-[#CF3434]",
              },
              {
                labelAr: "أعلى سعر (High)",
                labelEn: "Session High",
                val: safeHigh,
                set: (v: number) => {
                  setHighPx(Math.max(v, openPx, closePx));
                  onInteract?.();
                },
                accent: "accent-[#2584F5]",
              },
              {
                labelAr: "أدنى سعر (Low)",
                labelEn: "Session Low",
                val: safeLow,
                set: (v: number) => {
                  setLowPx(Math.min(v, openPx, closePx));
                  onInteract?.();
                },
                accent: "accent-[#2584F5]",
              },
            ].map((s) => (
              <div key={s.labelEn}>
                <div className="mb-1 flex justify-between">
                  <span className="font-medium text-q-inkSecondary">
                    {isAr ? s.labelAr : s.labelEn}
                  </span>
                  <span dir="ltr" className="font-mono font-semibold text-q-obsidian tabular-nums">
                    {s.val.toFixed(2)} SAR
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={30.5}
                  max={35.5}
                  step={0.05}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className={`w-full ${s.accent}`}
                />
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-q-azure/25 bg-q-subtle/80 p-3.5 text-xs leading-relaxed text-q-obsidian">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-semibold text-q-azureDeep">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                {isAr ? "التفسير الفوري" : "LIVE INTERPRETATION"}
              </span>
              <span dir="ltr">Body {bodyPct}%</span>
            </div>
            {patternSummary}
          </div>
        </div>
      </div>
    </div>
  );
}
