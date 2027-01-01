export function RegimeRidgelineHorizon({ isAr }: { isAr: boolean }) {
  // Deterministic KDE-shaped return distributions clipped at Tadawul's +-10% daily limit
  const ridges = [
    {
      labelAr: "توسع صحي · برنت > 75$",
      labelEn: "Healthy Expansion · Brent > $75",
      mean: 1.8,
      sigma: 2.1,
      n: 412,
      median: "+1.6%",
    },
    {
      labelAr: "تشديد ساما · ريبو ≥ 5.5%",
      labelEn: "SAMA Tightening · Repo ≥ 5.5%",
      mean: 0.4,
      sigma: 2.6,
      n: 368,
      median: "+0.3%",
    },
    {
      labelAr: "تقلب مرتفع · صدمة طاقة",
      labelEn: "High Volatility · Energy Shock",
      mean: -1.1,
      sigma: 3.4,
      n: 218,
      median: "-1.2%",
    },
    {
      labelAr: "ارتداد سيولة · تيسير نقدي",
      labelEn: "Liquidity Rebound · Easing",
      mean: 1.2,
      sigma: 2.2,
      n: 250,
      median: "+1.1%",
    },
  ];

  // Horizon 2-band diverging correlation strips (Heer, Kong & Agrawala CHI pattern)
  const horizonRows = [
    {
      pairAr: "أرامكو ↔ برنت",
      pairEn: "2222.SR ↔ Brent",
      latest: "+0.74",
      series: [0.42, 0.58, 0.71, 0.82, 0.69, 0.54, 0.61, 0.78, 0.85, 0.72, 0.66, 0.74],
    },
    {
      pairAr: "الراجحي ↔ ريبو ساما",
      pairEn: "1120.SR ↔ SAMA Repo",
      latest: "-0.48",
      series: [0.22, 0.1, -0.18, -0.42, -0.61, -0.55, -0.34, -0.22, -0.38, -0.52, -0.44, -0.48],
    },
    {
      pairAr: "سابك ↔ برنت",
      pairEn: "2010.SR ↔ Brent",
      latest: "+0.62",
      series: [0.51, 0.64, 0.75, 0.68, 0.45, 0.31, 0.49, 0.58, 0.66, 0.6, 0.57, 0.62],
    },
    {
      pairAr: "تاسي ↔ التضخم CPI",
      pairEn: "^TASI.SR ↔ Saudi CPI",
      latest: "-0.26",
      series: [-0.12, -0.24, -0.38, -0.45, -0.31, -0.15, 0.08, 0.14, -0.09, -0.21, -0.29, -0.26],
    },
  ];

  const makeRidgePath = (mean: number, sigma: number, baseY: number) => {
    const pts: string[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ret = -10 + (i / steps) * 20; // Tadawul +-10% daily limit
      const density = Math.exp(-0.5 * Math.pow((ret - mean) / sigma, 2));
      const x = 36 + (i / steps) * 428;
      const y = baseY - density * 44;
      pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `${pts.join(" ")} L 464 ${baseY} L 36 ${baseY} Z`;
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Ridgeline (Joyplot) Return Distributions */}
      <div className="q-card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <span className="q-eyebrow">
            {isAr
              ? "منحنيات التوزيع المتراكبة (Ridgeline · حد ±10%)"
              : "REGIME RETURN DISTRIBUTIONS (RIDGELINE · ±10% TASI CAP)"}
          </span>
        </div>

        <div className="space-y-1">
          <div dir="ltr" className="overflow-hidden rounded-inner bg-q-canvas/60 p-2">
            <svg style={{ direction: "ltr" }} viewBox="0 0 500 228" className="h-auto w-full select-none">
              {/* Zero line */}
              <line x1="250" y1="14" x2="250" y2="202" stroke="#0B0F14" strokeWidth="1" strokeDasharray="3 3" opacity="0.35" />

              {ridges.map((r, idx) => {
                const baseY = 58 + idx * 44;
                const d = makeRidgePath(r.mean, r.sigma, baseY);
                return (
                  <g key={r.labelEn}>
                    <path
                      d={d}
                      fill={r.mean >= 0 ? "#2584F5" : "#CF3434"}
                      fillOpacity="0.26"
                      stroke={r.mean >= 0 ? "#1663C7" : "#CF3434"}
                      strokeWidth="1.6"
                    />
                    <text
                      x="492"
                      y={baseY - 6}
                      textAnchor="end"
                      className="fill-q-obsidian font-mono text-[9.5px] font-semibold"
                    >
                      {r.median}
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              <text x="36" y="218" className="fill-q-inkMuted font-mono text-[9.5px]">-10%</text>
              <text x="250" y="218" textAnchor="middle" className="fill-q-obsidian font-mono text-[9.5px] font-semibold">0%</text>
              <text x="464" y="218" textAnchor="end" className="fill-q-inkMuted font-mono text-[9.5px]">+10%</text>
            </svg>
          </div>

          {/* Right-aligned Arabic / Left-aligned English Legend */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            {ridges.map((r) => (
              <div
                key={r.labelEn}
                className="flex items-center justify-between rounded-md bg-q-canvas/80 px-2.5 py-1"
              >
                <span className="truncate font-medium text-q-obsidian">
                  {isAr ? r.labelAr : r.labelEn}
                </span>
                <span dir="ltr" className="ms-1 font-mono text-[10px] text-q-inkMuted">
                  n={r.n}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Horizon 2-Band Correlation Strip */}
      <div className="q-card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <span className="q-eyebrow">
            {isAr
              ? "أفق الارتباط المتدرج (Horizon Strip · 60 يوم)"
              : "ROLLING 60D MACRO CORRELATION HORIZON STRIP"}
          </span>
          <span className="font-mono text-[10px] text-q-inkMuted">2-BAND DIVERGING</span>
        </div>

        <div className="space-y-3 pt-1">
          {horizonRows.map((row) => (
            <div key={row.pairEn} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-q-obsidian">
                  {isAr ? row.pairAr : row.pairEn}
                </span>
                <span
                  dir="ltr"
                  className={`font-mono text-[11px] font-semibold ${
                    row.latest.startsWith("+") ? "text-q-azureDeep" : "text-q-negative"
                  }`}
                >
                  ρ = {row.latest}
                </span>
              </div>
              <div
                dir="ltr"
                className="grid h-6 grid-cols-12 gap-0.5 overflow-hidden rounded-md border border-q-slate/70 bg-q-canvas p-0.5"
              >
                {row.series.map((v, i) => {
                  const abs = Math.abs(v);
                  const bg =
                    v >= 0
                      ? abs > 0.6
                        ? "bg-q-azure"
                        : "bg-q-powder"
                      : abs > 0.4
                        ? "bg-q-negative/85"
                        : "bg-rose-200";
                  return (
                    <div
                      key={i}
                      className={`h-full rounded-[2px] ${bg}`}
                      title={`ρ = ${v.toFixed(2)}`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-q-inkSecondary">
          {isAr
            ? "الأزرق الداكن يمثل ارتباطاً موجباً قوياً (>0.6)، والأحمر يمثل ارتباطاً عكسياً — يمكّنك من رصد انكسار الارتباط مع برنت أو ساما فوراً."
            : "Deep Azure marks strong positive coupling (>0.6), while Crimson flags inverse rate/inflation sensitivity — instantly revealing regime decoupling."}
        </p>
      </div>
    </div>
  );
}
