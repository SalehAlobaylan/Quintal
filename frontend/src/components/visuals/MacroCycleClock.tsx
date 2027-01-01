import { useState } from "react";

interface MacroClockPoint {
  quarter: string;
  growthZ: number; // Brent / Non-oil activity impulse (-2..+2)
  pressureZ: number; // SAMA Repo & CPI monetary pressure (-2..+2)
  samaRepo: number;
  cpi: number;
  brent: number;
  tasi3m: string;
  regimeAr: string;
  regimeEn: string;
}

const SAUDI_CYCLE_PATH: MacroClockPoint[] = [
  { quarter: "2023-Q1", growthZ: 0.9, pressureZ: 1.1, samaRepo: 5.5, cpi: 2.8, brent: 82.1, tasi3m: "+4.2%", regimeAr: "توسع مع تشديد", regimeEn: "Tightening Expansion" },
  { quarter: "2023-Q2", growthZ: 0.3, pressureZ: 1.4, samaRepo: 5.75, cpi: 2.7, brent: 77.8, tasi3m: "+2.1%", regimeAr: "دورة متأخرة", regimeEn: "Late-Cycle Plateau" },
  { quarter: "2023-Q3", growthZ: -0.2, pressureZ: 1.5, samaRepo: 6.0, cpi: 2.0, brent: 86.7, tasi3m: "-3.4%", regimeAr: "ضغط الفائدة", regimeEn: "Rate Pressure" },
  { quarter: "2023-Q4", growthZ: -0.7, pressureZ: 1.2, samaRepo: 6.0, cpi: 1.6, brent: 82.8, tasi3m: "+6.8%", regimeAr: "تباطؤ متوازن", regimeEn: "Controlled Slowdown" },
  { quarter: "2024-Q1", growthZ: -0.4, pressureZ: 0.8, samaRepo: 6.0, cpi: 1.7, brent: 83.2, tasi3m: "+3.9%", regimeAr: "بداية التعافي", regimeEn: "Early Recovery" },
  { quarter: "2024-Q2", growthZ: 0.1, pressureZ: 0.5, samaRepo: 6.0, cpi: 1.6, brent: 84.9, tasi3m: "-1.8%", regimeAr: "تعافٍ تدريجي", regimeEn: "Gradual Recovery" },
  { quarter: "2024-Q3", growthZ: 0.5, pressureZ: 0.0, samaRepo: 5.5, cpi: 1.6, brent: 78.6, tasi3m: "+4.5%", regimeAr: "تيسير نقدي", regimeEn: "Monetary Easing" },
  { quarter: "2024-Q4", growthZ: 0.8, pressureZ: -0.4, samaRepo: 5.0, cpi: 1.9, brent: 74.6, tasi3m: "+5.1%", regimeAr: "توسع صحي", regimeEn: "Healthy Expansion" },
  { quarter: "2025-Q2", growthZ: 1.1, pressureZ: -0.6, samaRepo: 4.75, cpi: 1.9, brent: 75.8, tasi3m: "+6.3%", regimeAr: "زخم غير نفطي", regimeEn: "Non-Oil Momentum" },
  { quarter: "2026-Q1", growthZ: 1.25, pressureZ: -0.35, samaRepo: 4.75, cpi: 1.9, brent: 76.4, tasi3m: "+7.4%", regimeAr: "توسع متوازن", regimeEn: "Balanced Expansion" },
];

export function MacroCycleClock({ isAr }: { isAr: boolean }) {
  const [activeIdx, setActiveIdx] = useState(SAUDI_CYCLE_PATH.length - 1);
  const current = SAUDI_CYCLE_PATH[activeIdx];

  const xScale = (z: number) => 270 + z * 115;
  const yScale = (z: number) => 150 - z * 65;

  const pathD = SAUDI_CYCLE_PATH.map((pt, i) => {
    const x = xScale(pt.growthZ);
    const y = yScale(pt.pressureZ);
    return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");

  return (
    <div className="q-card grid gap-5 p-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="q-eyebrow">
            {isAr
              ? "ساعة الدورة الاقتصادية السعودية (ساما × التضخم × برنت)"
              : "SAUDI MACRO CYCLE PHASE-SPACE CLOCK (SAMA × CPI × BRENT)"}
          </span>
          <span className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-0.5 font-mono text-[10px] text-q-inkSecondary">
            OECD / FIDELITY REGIME TRAJECTORY
          </span>
        </div>

        <div dir="ltr" className="overflow-hidden rounded-inner bg-q-canvas/60">
          <svg style={{ direction: "ltr" }} viewBox="0 0 540 300" className="h-auto w-full select-none">
            {/* 4 Phase Quadrants */}
            <rect x="40" y="20" width="230" height="130" fill="#FCE8E8" opacity="0.45" />
            <rect x="270" y="20" width="230" height="130" fill="#FEF3C7" opacity="0.42" />
            <rect x="40" y="150" width="230" height="130" fill="#EAF4FF" opacity="0.55" />
            <rect x="270" y="150" width="230" height="130" fill="#D8F3E8" opacity="0.48" />

            {/* Neutral Origin Axes */}
            <line x1="270" y1="20" x2="270" y2="280" stroke="#0B0F14" strokeWidth="1.1" strokeDasharray="4 4" opacity="0.45" />
            <line x1="40" y1="150" x2="500" y2="150" stroke="#0B0F14" strokeWidth="1.1" strokeDasharray="4 4" opacity="0.45" />

            {/* Quadrant Labels */}
            <text x="52" y="38" className="fill-q-negative text-[10px] font-semibold">
              {isAr ? "تشديد وتباطؤ · Contraction" : "CONTRACTION / TIGHT"}
            </text>
            <text x="488" y="38" textAnchor="end" className="fill-q-warning text-[10px] font-semibold">
              {isAr ? "دورة متأخرة · Late-Cycle" : "LATE-CYCLE / OVERHEAT"}
            </text>
            <text x="52" y="270" className="fill-q-azureDeep text-[10px] font-semibold">
              {isAr ? "تعافٍ مبكر · Recovery" : "RECOVERY / EASING"}
            </text>
            <text x="488" y="270" textAnchor="end" className="fill-q-positive text-[10px] font-semibold">
              {isAr ? "توسع صحي · Expansion" : "HEALTHY EXPANSION"}
            </text>

            {/* Trajectory Ribbon */}
            <path
              d={pathD}
              fill="none"
              stroke="#2584F5"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.72"
            />

            {/* Quarter Nodes */}
            {SAUDI_CYCLE_PATH.map((pt, idx) => {
              const x = xScale(pt.growthZ);
              const y = yScale(pt.pressureZ);
              const isActive = idx === activeIdx;
              const isLatest = idx === SAUDI_CYCLE_PATH.length - 1;
              return (
                <g
                  key={pt.quarter}
                  className="cursor-pointer"
                  onClick={() => setActiveIdx(idx)}
                  onMouseEnter={() => setActiveIdx(idx)}
                >
                  {isActive && (
                    <circle cx={x} cy={y} r="13" fill="#D6EAFF" stroke="#2584F5" strokeWidth="1.6" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={isActive ? 6 : isLatest ? 5.5 : 4}
                    fill={isActive ? "#0B0F14" : "#2584F5"}
                    opacity={0.35 + (idx / SAUDI_CYCLE_PATH.length) * 0.65}
                  />
                  {(isActive || idx === 0 || isLatest) && (
                    <text
                      x={x}
                      y={y - 12}
                      textAnchor="middle"
                      className="fill-q-obsidian font-mono text-[9.5px] font-semibold"
                    >
                      {pt.quarter}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Axis captions */}
            <text x="270" y="295" textAnchor="middle" className="fill-q-inkMuted font-mono text-[9.5px]">
              Brent &amp; Non-Oil Activity Impulse (Z-Score) →
            </text>
          </svg>
        </div>
      </div>

      {/* Deep Obsidian Active Regime Readout */}
      <div className="q-obsidian-card flex flex-col justify-between p-5 lg:col-span-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
            {isAr ? "قراءة الربع المحدد" : "SELECTED REGIME QUARTER"}
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span dir="ltr" className="font-mono text-2xl font-semibold text-q-powder">
              {current.quarter}
            </span>
            <span className="rounded-full bg-q-azure/25 px-2.5 py-0.5 text-[11px] font-semibold text-q-powder">
              {isAr ? current.regimeAr : current.regimeEn}
            </span>
          </div>

          <div className="mt-4 space-y-2.5 border-t border-q-obsidianBorder pt-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">{isAr ? "ريبو ساما (SAMA Repo)" : "SAMA Repo"}</span>
              <span dir="ltr" className="font-mono font-semibold text-q-surface">{current.samaRepo.toFixed(2)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isAr ? "التضخم السعودي (CPI)" : "Saudi CPI YoY"}</span>
              <span dir="ltr" className="font-mono font-semibold text-q-surface">{current.cpi.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isAr ? "خام برنت (Brent)" : "Brent Crude"}</span>
              <span dir="ltr" className="font-mono font-semibold text-q-surface">${current.brent.toFixed(1)}</span>
            </div>
            <div className="flex justify-between border-t border-q-obsidianBorder pt-2.5">
              <span className="text-slate-400">{isAr ? "عائد تاسي اللاحق (3 أشهر)" : "TASI Fwd 3M Return"}</span>
              <span
                dir="ltr"
                className={`font-mono font-semibold ${
                  current.tasi3m.startsWith("+") ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {current.tasi3m}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
          {isAr
            ? "مرّر أو اضغط على أي ربع في الساعة لمراجعة انتقال النظام الاقتصادي وأثره الفعلي على عوائد تاسي."
            : "Hover or click any quarter on the clock to inspect Saudi macro regime transitions and TASI forward returns."}
        </p>
      </div>
    </div>
  );
}
