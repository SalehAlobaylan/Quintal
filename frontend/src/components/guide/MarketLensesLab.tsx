import { useEffect, useState } from "react";
import { CheckCircle2, Pause, Play, Sparkles } from "lucide-react";

interface MarketLensesLabProps {
  isAr: boolean;
  onInteract?: () => void;
}

export function MarketLensesLab({ isAr, onInteract }: MarketLensesLabProps) {
  // Left sub-lab: MST Contagion (Calm vs Crisis) + click-to-identify strongest pair
  const [regime, setRegime] = useState<"calm" | "crisis">("calm");
  const [rhoCut, setRhoCut] = useState(0.55);
  const [mstPicked, setMstPicked] = useState<string | null>(null);

  // Right sub-lab: RRG Clockwise Rotation Scrubber
  const [weekIdx, setWeekIdx] = useState(4);
  const [playingRrg, setPlayingRrg] = useState(false);

  useEffect(() => {
    if (!playingRrg) return;
    const t = window.setInterval(() => {
      setWeekIdx((prev) => (prev >= 11 ? 0 : prev + 1));
    }, 650);
    return () => window.clearInterval(t);
  }, [playingRrg]);

  const mstNodes = [
    { id: "^TASI", label: "^TASI", x: 180, y: 95 },
    { id: "1120", label: "1120", x: regime === "crisis" ? 112 : 76, y: regime === "crisis" ? 56 : 42 },
    { id: "2222", label: "2222", x: regime === "crisis" ? 250 : 288, y: regime === "crisis" ? 58 : 44 },
    { id: "2010", label: "2010", x: regime === "crisis" ? 256 : 294, y: regime === "crisis" ? 136 : 150 },
    { id: "7010", label: "7010", x: regime === "crisis" ? 106 : 72, y: regime === "crisis" ? 138 : 152 },
  ];

  const mstEdges = [
    { id: "1120-TASI", from: 0, to: 1, rho: regime === "crisis" ? 0.94 : 0.81 },
    { id: "2222-TASI", from: 0, to: 2, rho: regime === "crisis" ? 0.89 : 0.68 },
    { id: "2222-2010", from: 2, to: 3, rho: regime === "crisis" ? 0.91 : 0.74 },
    { id: "7010-TASI", from: 0, to: 4, rho: regime === "crisis" ? 0.82 : 0.44 },
  ];

  const strongestEdgeId = "1120-TASI";

  // RRG comet trail for 2222.SR rotating clockwise through all 4 quadrants
  const trailLen = 5;
  const rrgPts = Array.from({ length: trailLen }, (_, k) => {
    const step = Math.max(0, weekIdx - (trailLen - 1 - k));
    const angle = -2.2 + step * 0.52;
    const rsRatio = Number((100 + Math.cos(angle) * 3.6).toFixed(1));
    const rsMom = Number((100 + Math.sin(angle) * 3.2).toFixed(1));
    const x = 180 + (rsRatio - 100) * 34;
    const y = 96 - (rsMom - 100) * 20;
    return { x, y, rsRatio, rsMom };
  });
  const rrgHead = rrgPts[rrgPts.length - 1];
  const rrgPath = rrgPts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

  const quadInfo = (() => {
    if (rrgHead.rsRatio >= 100 && rrgHead.rsMom >= 100) {
      return {
        tone: "text-q-positive",
        ar: "ربع قيادي (Leading +/+): السهم يتفوق على تاسي وزخمه ما زال يتسارع.",
        en: "Leading (+/+): Outperforming TASI with accelerating momentum.",
      };
    }
    if (rrgHead.rsRatio >= 100 && rrgHead.rsMom < 100) {
      return {
        tone: "text-q-warning",
        ar: "ربع يضعف (Weakening +/-): ما زال أعلى من تاسي لكن الزخم بدأ يهدأ — إشارة مراقبة لجني الأرباح.",
        en: "Weakening (+/-): Still above TASI, but momentum is cooling — watch for rotation.",
      };
    }
    if (rrgHead.rsRatio < 100 && rrgHead.rsMom >= 100) {
      return {
        tone: "text-q-azureDeep",
        ar: "ربع يتحسّن (Improving -/+): مرحلة التجميع المبكر — زخم صاعد قبل الاختراق القيادي.",
        en: "Improving (-/+): Early turn-around — momentum rising ahead of leadership.",
      };
    }
    return {
      tone: "text-q-negative",
      ar: "ربع متأخر (Lagging -/-): أضعف من تاسي وزخم هابط — انتظر تحول الزخم لأعلى أولًا.",
      en: "Lagging (-/-): Trailing TASI with weak momentum — wait for momentum turn.",
    };
  })();

  return (
    <div className="q-card space-y-5 p-5 sm:p-6">
      <div>
        <span className="q-eyebrow">
          {isAr
            ? "المحطة 04 // أجزاء حية من عدسات «قنطار» (MST + RRG)"
            : "STATION 04 // LIVE MINI-LABS FOR MST CORRELATION & RRG ROTATION"}
        </span>
        <h2 className="mt-1 text-lg font-bold text-q-obsidian">
          {isAr
            ? "جرّب صدمات الارتباط ودوران الزخم بيدك داخل نسخة مصغّرة معزولة"
            : "Simulate Correlation Shocks and Clockwise Rotation Hands-On"}
        </h2>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* SUB-LAB A: MST CORRELATION & CRISIS CONTRACTION */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-q-obsidian">
              {isAr ? "أ. شبكة الارتباط MST (سوق هادئ ↔ أزمة)" : "A. MST Correlation (Calm ↔ Crisis)"}
            </span>
            <div className="flex rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setRegime("calm");
                  onInteract?.();
                }}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  regime === "calm" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "سوق هادئ" : "Calm"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegime("crisis");
                  onInteract?.();
                }}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  regime === "crisis" ? "bg-q-negative text-white" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "أزمة هبوط" : "Crisis"}
              </button>
            </div>
          </div>

          <div dir="ltr" className="rounded-xl border border-q-slate/70 bg-q-surface p-2">
            <svg viewBox="0 0 360 190" style={{ direction: "ltr" }} className="h-44 w-full select-none">
              {mstEdges.map((e) => {
                const a = mstNodes[e.from];
                const b = mstNodes[e.to];
                const strong = e.rho >= rhoCut;
                const picked = mstPicked === e.id;
                return (
                  <g
                    key={e.id}
                    className="cursor-pointer"
                    onClick={() => {
                      setMstPicked(e.id);
                      onInteract?.();
                    }}
                  >
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={picked ? "#0E8F63" : e.rho >= 0.8 ? "#2584F5" : "#0B0F14"}
                      strokeWidth={1.5 + e.rho * 3.2}
                      strokeDasharray={strong ? undefined : "4 4"}
                      opacity={strong ? 1 : 0.25}
                      className="transition-all duration-300"
                    />
                    <rect
                      x={(a.x + b.x) / 2 - 21}
                      y={(a.y + b.y) / 2 - 9}
                      width="42"
                      height="18"
                      rx="9"
                      fill={picked ? "#D8F3E8" : "#F4F9FF"}
                      stroke={picked ? "#0E8F63" : e.rho >= 0.8 ? "#2584F5" : "#CDDCE8"}
                      strokeWidth="1"
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 + 3.5}
                      textAnchor="middle"
                      className="fill-q-obsidian font-mono text-[9.5px] font-semibold"
                    >
                      ρ {e.rho.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {mstNodes.map((n, i) => (
                <g key={n.id} className="transition-all duration-300">
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={i === 0 ? 19 : 15}
                    fill={i === 0 ? "#2584F5" : "#0B0F14"}
                  />
                  <text
                    x={n.x}
                    y={n.y + 3.5}
                    textAnchor="middle"
                    className="fill-white font-mono text-[9px] font-semibold"
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="text-q-inkSecondary">
                {isAr ? "فلتر قوة الارتباط" : "Correlation Filter"}
              </span>
              <span dir="ltr" className="font-mono font-semibold text-q-azureDeep">
                |ρ| ≥ {rhoCut.toFixed(2)}
              </span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={0.3}
              max={0.9}
              step={0.05}
              value={rhoCut}
              onChange={(e) => {
                setRhoCut(Number(e.target.value));
                onInteract?.();
              }}
              className="w-full accent-[#2584F5]"
            />

            <div className="rounded-xl border border-q-azure/20 bg-q-subtle/80 px-3 py-2 text-[11px] text-q-obsidian">
              {mstPicked === strongestEdgeId ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-q-positive">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isAr
                    ? "ممتاز! الراجحي (1120) وتاسي (^TASI) هما أقوى رابط في الشبكة."
                    : "Correct! Al Rajhi (1120) ↔ ^TASI is the strongest link in the backbone."}
                </span>
              ) : (
                <span>
                  {isAr
                    ? "تحدٍّ صغير: اضغط على شارة (ρ) لأقوى رابط في الشبكة — ثم جرّب زر «أزمة هبوط» لترى كيف تتقلص المسافات!"
                    : "Mini-challenge: Click the strongest (ρ) badge — then toggle Crisis to watch the tree contract!"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* SUB-LAB B: RRG CLOCKWISE ROTATION SCRUBBER */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-q-obsidian">
              {isAr ? "ب. دورة الدوران النسبي RRG (12 أسبوعًا)" : "B. RRG Clockwise Rotation (12 Weeks)"}
            </span>
            <button
              type="button"
              onClick={() => {
                setPlayingRrg((p) => !p);
                onInteract?.();
              }}
              className="inline-flex items-center gap-1 rounded-full bg-q-obsidian px-3 py-1 text-[11px] font-semibold text-q-surface hover:bg-q-azure"
            >
              {playingRrg ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{playingRrg ? (isAr ? "إيقاف" : "Pause") : isAr ? "تشغيل الدورة" : "Play Cycle"}</span>
            </button>
          </div>

          <div dir="ltr" className="rounded-xl border border-q-slate/70 bg-q-surface p-2">
            <svg viewBox="0 0 360 190" style={{ direction: "ltr" }} className="h-44 w-full select-none">
              <rect x="24" y="14" width="156" height="82" fill="#EAF4FF" opacity="0.65" />
              <rect x="180" y="14" width="156" height="82" fill="#D8F3E8" opacity="0.55" />
              <rect x="24" y="96" width="156" height="82" fill="#FCE8E8" opacity="0.55" />
              <rect x="180" y="96" width="156" height="82" fill="#FEF3C7" opacity="0.5" />
              <line x1="180" y1="14" x2="180" y2="178" stroke="#0B0F14" strokeDasharray="3 3" opacity="0.4" />
              <line x1="24" y1="96" x2="336" y2="96" stroke="#0B0F14" strokeDasharray="3 3" opacity="0.4" />

              <text x="32" y="28" className="fill-q-azureDeep font-mono text-[8.5px] font-semibold">Improving</text>
              <text x="328" y="28" textAnchor="end" className="fill-q-positive font-mono text-[8.5px] font-semibold">Leading</text>
              <text x="32" y="170" className="fill-q-negative font-mono text-[8.5px] font-semibold">Lagging</text>
              <text x="328" y="170" textAnchor="end" className="fill-q-warning font-mono text-[8.5px] font-semibold">Weakening</text>

              <path d={rrgPath} fill="none" stroke="#2584F5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {rrgPts.slice(0, -1).map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={2.2 + i * 0.5} fill="#2584F5" opacity={0.28 + i * 0.16} />
              ))}
              <circle cx={rrgHead.x} cy={rrgHead.y} r="9" fill="#D6EAFF" stroke="#2584F5" strokeWidth="1.8" />
              <circle cx={rrgHead.x} cy={rrgHead.y} r="4" fill="#2584F5" />
              <text x={rrgHead.x + 12} y={rrgHead.y + 3} className="fill-q-obsidian font-mono text-[9.5px] font-bold">
                2222.SR
              </text>
            </svg>
          </div>

          <div className="space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="text-q-inkSecondary">
                {isAr ? "اسحب الزمن لرؤية الدوران" : "Scrub Weekly Timeline"}
              </span>
              <span dir="ltr" className="font-mono font-semibold text-q-azureDeep">
                W{weekIdx + 1}/12 · RS {rrgHead.rsRatio}
              </span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={0}
              max={11}
              step={1}
              value={weekIdx}
              onChange={(e) => {
                setPlayingRrg(false);
                setWeekIdx(Number(e.target.value));
                onInteract?.();
              }}
              className="w-full accent-[#2584F5]"
            />

            <div className={`flex items-start gap-1.5 rounded-xl bg-q-surface px-3 py-2 text-[11px] font-medium shadow-sm ${quadInfo.tone}`}>
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{isAr ? quadInfo.ar : quadInfo.en}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
