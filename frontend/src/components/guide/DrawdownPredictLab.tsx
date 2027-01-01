import { useState } from "react";
import { CheckCircle2, HelpCircle, Sparkles } from "lucide-react";

interface DrawdownPredictLabProps {
  isAr: boolean;
  onInteract?: () => void;
}

export function DrawdownPredictLab({ isAr, onInteract }: DrawdownPredictLabProps) {
  const [guess, setGuess] = useState<number | null>(null);
  const [dropPct, setDropPct] = useState<number>(50);

  const capital = 100_000;
  const remaining = Math.round(capital * (1 - dropPct / 100));
  const recoveryPct = Number(((dropPct / (100 - dropPct)) * 100).toFixed(1));

  // Build nonlinear curve points for d = 5..80
  const curvePts = Array.from({ length: 16 }, (_, i) => {
    const d = 5 + i * 5;
    const rec = (d / (100 - d)) * 100;
    const x = 44 + ((d - 5) / 75) * 340;
    const y = 162 - (Math.min(400, rec) / 400) * 136;
    return { d, rec, x, y };
  });
  const curvePath = curvePts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const curX = 44 + ((dropPct - 5) / 75) * 340;
  const curY = 162 - (Math.min(400, recoveryPct) / 400) * 136;

  return (
    <div className="q-card space-y-4 p-5 sm:p-6">
      <div>
        <span className="q-eyebrow">
          {isAr
            ? "المحطة 03 // توقّع ثم اكتشف (عدم تماثل التراجع الأقصى)"
            : "STATION 03 // PREDICT THEN REVEAL (DRAWDOWN ASYMMETRY)"}
        </span>
        <h2 className="mt-1 text-lg font-bold text-q-obsidian">
          {isAr
            ? "لماذا حماية رأس المال أهم من مطاردة أعلى عائد؟"
            : "Why Avoiding Deep Drawdowns Beats Chasing High Returns"}
        </h2>
      </div>

      {/* Step 1: Brilliant-Style Predict Gate */}
      <div className="rounded-2xl border border-q-powder bg-q-subtle/75 p-4">
        <div className="flex items-start gap-2 text-xs font-semibold text-q-obsidian">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-q-azure" />
          <span>
            {isAr
              ? "توقّع أولًا: لو كانت محفظتك 100,000 ريال وهبطت بنسبة −50% (لتصبح 50,000 ريال)، كم بالمئة ربح تحتاج لتعود إلى 100,000 ريال؟"
              : "Predict first: If your 100,000 SAR portfolio drops −50% (to 50,000 SAR), what % gain is needed to break even?"}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[50, 75, 100].map((opt) => {
            const chosen = guess === opt;
            const correct = opt === 100;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setGuess(opt);
                  setDropPct(50);
                  onInteract?.();
                }}
                dir="ltr"
                className={`rounded-full border px-4 py-1.5 font-mono text-xs font-semibold transition ${
                  chosen
                    ? correct
                      ? "border-q-positive bg-q-positive text-white"
                      : "border-q-negative bg-q-negative text-white"
                    : "border-q-slate bg-q-surface text-q-obsidian hover:border-q-azure"
                }`}
              >
                +{opt}%
              </button>
            );
          })}

          {guess !== null && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-q-obsidian">
              <CheckCircle2
                className={`h-4 w-4 ${guess === 100 ? "text-q-positive" : "text-q-warning"}`}
              />
              {guess === 100
                ? isAr
                  ? "إجابة دقيقة! لأن +100% على 50,000 يعيدك إلى 100,000 ريال."
                  : "Spot on! +100% on 50,000 SAR brings you back to 100,000 SAR."
                : isAr
                  ? `الحدس الخطي يخدعنا: +${guess}% على 50,000 يعطيك ${(50000 * (1 + guess / 100)).toLocaleString()} ريال فقط — الصحيح هو +100%!`
                  : `Linear intuition tricks us: +${guess}% on 50,000 only reaches ${(50000 * (1 + guess / 100)).toLocaleString()} SAR — you actually need +100%!`}
            </span>
          )}
        </div>
      </div>

      {/* Step 2: Live Nonlinear Curve + Slider */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div dir="ltr" className="rounded-2xl border border-q-slate bg-gradient-to-b from-q-canvas/90 to-q-surface p-3">
            <svg viewBox="0 0 420 190" style={{ direction: "ltr" }} className="h-48 w-full select-none">
              {/* Grid lines */}
              {[0, 100, 200, 300, 400].map((val) => {
                const y = 162 - (val / 400) * 136;
                return (
                  <g key={val}>
                    <line x1="44" y1={y} x2="390" y2={y} stroke="#DCE7F2" strokeDasharray="3 4" />
                    <text x="38" y={y + 3} textAnchor="end" className="fill-q-inkMuted font-mono text-[8.5px]">
                      +{val}%
                    </text>
                  </g>
                );
              })}

              {/* Naive Linear Reference (y = x) */}
              <line
                x1="44"
                y1={162 - (5 / 400) * 136}
                x2="384"
                y2={162 - (80 / 400) * 136}
                stroke="#94A3B8"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text x="384" y="144" textAnchor="end" className="fill-q-inkMuted font-mono text-[8px]">
                Linear guess (1:1)
              </text>

              {/* True Nonlinear Recovery Curve */}
              <path
                d={curvePath}
                fill="none"
                stroke="#CF3434"
                strokeWidth="2.6"
                strokeLinecap="round"
              />

              {/* Active Drop Indicator */}
              <line x1={curX} y1={curY} x2={curX} y2="162" stroke="#2584F5" strokeDasharray="3 3" />
              <circle cx={curX} cy={curY} r="7" fill="#D6EAFF" stroke="#2584F5" strokeWidth="2" />
              <circle cx={curX} cy={curY} r="3.2" fill="#CF3434" />

              {/* X-axis ticks */}
              {[10, 25, 50, 75].map((d) => {
                const x = 44 + ((d - 5) / 75) * 340;
                return (
                  <text key={d} x={x} y="178" textAnchor="middle" className="fill-q-inkSecondary font-mono text-[8.5px]">
                    -{d}%
                  </text>
                );
              })}
              <text x="215" y="189" textAnchor="middle" className="fill-q-inkMuted font-mono text-[8px]">
                Drawdown Depth (-%) →
              </text>
            </svg>
          </div>
        </div>

        <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
          <div className="rounded-2xl border border-q-slate bg-q-canvas/70 p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-q-obsidian">
                {isAr ? "اسحب عمق الهبوط (Drawdown)" : "Drag Drawdown Depth"}
              </span>
              <span dir="ltr" className="font-mono text-sm font-bold text-q-negative tabular-nums">
                -{dropPct}%
              </span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={5}
              max={80}
              step={5}
              value={dropPct}
              onChange={(e) => {
                setDropPct(Number(e.target.value));
                onInteract?.();
              }}
              className="w-full accent-[#CF3434]"
            />

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-q-surface p-3 shadow-sm">
                <div className="text-[10.5px] text-q-inkMuted">
                  {isAr ? "المتبقي من 100,000" : "Remaining of 100k"}
                </div>
                <div dir="ltr" className="mt-0.5 font-mono text-base font-bold text-q-obsidian tabular-nums">
                  {remaining.toLocaleString()} SAR
                </div>
              </div>
              <div className="rounded-xl bg-q-obsidian p-3 text-q-surface">
                <div className="text-[10.5px] text-q-powder/80">
                  {isAr ? "الربح المطلوب للتعافي" : "Required Gain"}
                </div>
                <div dir="ltr" className="mt-0.5 font-mono text-base font-bold text-rose-300 tabular-nums">
                  +{recoveryPct}%
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-q-azure/25 bg-q-subtle/75 p-3 text-[11.5px] leading-relaxed text-q-obsidian">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-azure" />
            <span>
              {isAr
                ? "لهذا يعرض قنطار «التراجع الأقصى Max Drawdown» ومنزلق «وقف الخسارة SL%» بوضوح دائم؛ لأن إيقاف الخسارة عند −10% يحتاج +11.1% فقط للتعافي."
                : "That is why Quintal highlights Max Drawdown and Stop Loss (SL%) everywhere — capping a loss at −10% only needs +11.1% to recover."}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
