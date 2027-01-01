/**
 * Bespoke Micro-SVG Strategy Signal Schematics for the Research Studio Picker.
 *
 * Each schematic renders on a recessed Obsidian telemetry canvas (260x88) with
 * clear visual encoding of price/indicator geometry, entry (emerald) and exit (rose)
 * triggers, and regime fit labels.
 */

export type StrategySchematicKey =
  | "sma-cross"
  | "rsi-reversion"
  | "bollinger"
  | "macd"
  | "adx-ema"
  | "stochastic"
  | "vol-capped"
  | "zscore"
  | "donchian";

export function resolveStrategySchematicKey(input: {
  slug?: string;
  name?: string;
  category?: string;
  mode?: string;
  code?: string | null;
}): StrategySchematicKey {
  const hay = `${input.slug ?? ""} ${input.name ?? ""} ${input.code ?? ""}`.toLowerCase();
  if (hay.includes("zscore") || hay.includes("z-score") || hay.includes("z_score")) {
    return "zscore";
  }
  if (hay.includes("vol-capped") || hay.includes("vol_cap") || hay.includes("ann_vol")) {
    return "vol-capped";
  }
  if (hay.includes("macd")) return "macd";
  if (hay.includes("adx")) return "adx-ema";
  if (hay.includes("stoch")) return "stochastic";
  if (hay.includes("bollinger") || hay.includes("bb_lower") || hay.includes("bb_upper")) {
    return "bollinger";
  }
  if (hay.includes("donchian") || hay.includes("highest(")) return "donchian";
  if (hay.includes("rsi")) return "rsi-reversion";
  if (input.category === "mean_reversion") return "rsi-reversion";
  if (input.category === "momentum") return "macd";
  if (input.category === "volatility") return "bollinger";
  return "sma-cross";
}

export function getRegimeLabel(
  key: StrategySchematicKey,
  isAr: boolean
): { regime: string; signalCue: string } {
  const map: Record<
    StrategySchematicKey,
    { ar: [string, string]; en: [string, string] }
  > = {
    "sma-cross": {
      ar: ["الاتجاهات الممتدة", "تقاطع سريع فوق البطيء"],
      en: ["Sustained Trends", "Fast crosses above Slow"],
    },
    "rsi-reversion": {
      ar: ["تصحيحات داخل اتجاه صاعد", "تشبع بيعي + فوق SMA"],
      en: ["Pullbacks in Uptrends", "Oversold + Above SMA"],
    },
    bollinger: {
      ar: ["أسواق متذبذبة ومعتدلة", "لمس النطاق السفلي ← المتوسط"],
      en: ["Range & Vol Regimes", "Lower Band → Mean"],
    },
    macd: {
      ar: ["تحولات الزخم السريعة", "MACD فوق خط الإشارة"],
      en: ["Momentum Shifts", "MACD > Signal Impulse"],
    },
    "adx-ema": {
      ar: ["اختراقات قوية (لا عرضية)", "تقاطع EMA + قوة ADX"],
      en: ["Strong Breakouts Only", "EMA Cross + ADX > τ"],
    },
    stochastic: {
      ar: ["ارتدادات سيولة قصيرة", "%K تحت 25 داخل اتجاه"],
      en: ["Short Liquidity Sweeps", "%K < 25 inside Trend"],
    },
    "vol-capped": {
      ar: ["زخم محمي من القفزات", "EMA صاعد + تقلب منضبط"],
      en: ["Calm Momentum Regimes", "EMA Up + Vol < Cap"],
    },
    zscore: {
      ar: ["انحرافات إحصائية حادة", "Z < -1.5 ← عودة للمتوسط"],
      en: ["Statistical Dislocations", "Z < -1.5 → Mean Reversion"],
    },
    donchian: {
      ar: ["اختراقات قمم طويلة", "قمة N يوم ← قاع M يوم"],
      en: ["Breakout Expansion", "N-Day High → M-Day Low"],
    },
  };
  const [regime, signalCue] = isAr ? map[key].ar : map[key].en;
  return { regime, signalCue };
}

interface StrategySchematicProps {
  schematicKey: StrategySchematicKey;
  isAr: boolean;
}

export function StrategySchematic({ schematicKey, isAr }: StrategySchematicProps) {
  const { regime, signalCue } = getRegimeLabel(schematicKey, isAr);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#1E2A3B]"
      style={{
        backgroundColor: "#0B0F14",
        backgroundImage:
          "radial-gradient(circle at 85% 15%, rgba(37,132,245,0.14), transparent 55%), linear-gradient(180deg, #0D131C 0%, #090D12 100%)",
      }}
    >
      {/* Top telemetry bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-1.5 text-[10px]">
        <span className="font-medium text-q-powder/90">
          {isAr ? `البيئة المثلى: ${regime}` : `Best Regime: ${regime}`}
        </span>
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300">
          {signalCue}
        </span>
      </div>

      {/* SVG Canvas (always LTR for chart geometry) */}
      <div dir="ltr" className="px-2.5 py-2">
        <svg
          viewBox="0 0 260 88"
          className="h-[88px] w-full"
          role="img"
          aria-label={signalCue}
        >
          {/* Subtle telemetry gridlines */}
          <g stroke="rgba(184,217,248,0.08)" strokeWidth="0.75">
            <line x1="8" y1="22" x2="252" y2="22" strokeDasharray="2 3" />
            <line x1="8" y1="44" x2="252" y2="44" strokeDasharray="2 3" />
            <line x1="8" y1="66" x2="252" y2="66" strokeDasharray="2 3" />
          </g>

          {schematicKey === "sma-cross" && (
            <>
              {/* Price whisper */}
              <path
                d="M10 66 L32 62 L52 68 L74 52 L98 44 L124 30 L152 24 L178 34 L204 48 L228 56 L250 52"
                fill="none"
                stroke="rgba(226,232,240,0.22)"
                strokeWidth="1.2"
              />
              {/* Slow SMA */}
              <path
                d="M10 62 C55 60, 95 52, 138 40 C175 30, 212 42, 250 48"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Fast SMA */}
              <path
                d="M10 70 C45 68, 72 56, 98 38 C126 19, 160 18, 188 41 C208 57, 230 60, 250 56"
                fill="none"
                stroke="#2584F5"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              {/* Buy Golden Cross */}
              <circle cx="80" cy="52" r="5" fill="#10B981" fillOpacity="0.22" />
              <circle cx="80" cy="52" r="3" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="64" y="42" fill="#34D399" fontSize="8" fontFamily="monospace" fontWeight="600">
                BUY
              </text>
              {/* Exit Death Cross */}
              <circle cx="187" cy="40" r="5" fill="#F43F5E" fillOpacity="0.22" />
              <circle cx="187" cy="40" r="3" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="194" y="34" fill="#FDA4AF" fontSize="8" fontFamily="monospace" fontWeight="600">
                EXIT
              </text>
              {/* Legend */}
              <text x="12" y="14" fill="#60A5FA" fontSize="7.5" fontFamily="monospace">
                — Fast SMA
              </text>
              <text x="72" y="14" fill="#FBBF24" fontSize="7.5" fontFamily="monospace">
                — Slow SMA
              </text>
            </>
          )}

          {schematicKey === "rsi-reversion" && (
            <>
              {/* Upper mini price + trend SMA */}
              <path
                d="M12 30 C75 26, 155 18, 248 12"
                fill="none"
                stroke="#2584F5"
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              <path
                d="M12 28 L42 22 L66 34 L94 18 L138 14 L164 26 L196 12 L248 10"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.4"
              />
              {/* Divider */}
              <line x1="8" y1="44" x2="252" y2="44" stroke="rgba(148,163,184,0.2)" strokeWidth="0.8" />
              {/* Oversold / Overbought bands */}
              <rect x="10" y="69" width="240" height="13" fill="rgba(16,185,129,0.08)" rx="2" />
              <rect x="10" y="47" width="240" height="10" fill="rgba(244,63,94,0.08)" rx="2" />
              <text x="234" y="54" fill="#FDA4AF" fontSize="7" fontFamily="monospace">
                70
              </text>
              <text x="234" y="78" fill="#34D399" fontSize="7" fontFamily="monospace">
                30
              </text>
              {/* RSI Curve */}
              <path
                d="M12 58 L40 54 L66 77 L98 56 L136 50 L164 74 L196 51 L230 58"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Buy & Exit Markers */}
              <circle cx="66" cy="77" r="3.2" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <circle cx="136" cy="50" r="3.2" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="72" y="81" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY &lt;30
              </text>
              <text x="142" y="53" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                EXIT
              </text>
            </>
          )}

          {schematicKey === "bollinger" && (
            <>
              {/* Shaded Bollinger Envelope */}
              <path
                d="M10 30 C60 28, 100 14, 150 18 C195 22, 222 26, 250 24 L250 64 C222 66, 195 72, 150 76 C100 80, 60 64, 10 62 Z"
                fill="rgba(37,132,245,0.12)"
              />
              {/* Upper / Lower / Middle bands */}
              <path
                d="M10 30 C60 28, 100 14, 150 18 C195 22, 222 26, 250 24"
                fill="none"
                stroke="rgba(96,165,250,0.55)"
                strokeWidth="1.2"
              />
              <path
                d="M10 62 C60 64, 100 80, 150 76 C195 72, 222 66, 250 64"
                fill="none"
                stroke="rgba(96,165,250,0.55)"
                strokeWidth="1.2"
              />
              <path
                d="M10 46 C60 46, 100 47, 150 47 C195 47, 222 46, 250 44"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.1"
                strokeDasharray="3 3"
              />
              {/* Price piercing lower band then reverting to mean */}
              <path
                d="M10 48 L44 42 L74 56 L104 79 L136 62 L166 46 L202 36 L248 44"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="104" cy="79" r="3.4" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="111" y="82" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY &lt; -2σ
              </text>
              <circle cx="166" cy="46" r="3.4" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="172" y="42" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                EXIT μ
              </text>
            </>
          )}

          {schematicKey === "macd" && (
            <>
              {/* Zero line */}
              <line x1="10" y1="50" x2="250" y2="50" stroke="rgba(148,163,184,0.28)" strokeWidth="1" />
              {/* Histogram bars */}
              {[
                { x: 24, h: -10 },
                { x: 38, h: -16 },
                { x: 52, h: -12 },
                { x: 66, h: -5 },
                { x: 84, h: 7 },
                { x: 98, h: 15 },
                { x: 112, h: 22 },
                { x: 126, h: 26 },
                { x: 140, h: 20 },
                { x: 154, h: 12 },
                { x: 168, h: 4 },
                { x: 186, h: -8 },
                { x: 200, h: -14 },
                { x: 214, h: -10 },
                { x: 228, h: -4 },
              ].map((b, i) => (
                <rect
                  key={i}
                  x={b.x}
                  y={b.h > 0 ? 50 - b.h : 50}
                  width="7"
                  height={Math.abs(b.h)}
                  rx="1.5"
                  fill={b.h > 0 ? "rgba(16,185,129,0.42)" : "rgba(244,63,94,0.38)"}
                />
              ))}
              {/* MACD & Signal curves */}
              <path
                d="M14 58 C44 68, 66 56, 86 44 C112 28, 138 20, 166 44 C188 62, 212 64, 246 52"
                fill="none"
                stroke="#2584F5"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M14 55 C46 62, 72 58, 96 47 C124 34, 150 32, 178 48 C200 60, 224 58, 246 54"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="80" cy="48" r="3.2" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="64" y="38" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY
              </text>
              <circle cx="174" cy="46" r="3.2" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="178" y="38" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                EXIT
              </text>
            </>
          )}

          {schematicKey === "adx-ema" && (
            <>
              {/* Choppy zone shaded muted */}
              <rect x="10" y="10" width="84" height="68" fill="rgba(148,163,184,0.06)" rx="4" />
              <text x="18" y="21" fill="#64748B" fontSize="7" fontFamily="monospace">
                ADX &lt; 20 (SKIP)
              </text>
              {/* EMA pair */}
              <path
                d="M12 40 L34 36 L56 42 L80 38 L112 32 L152 22 L198 16 L246 24"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.5"
              />
              <path
                d="M12 43 L34 33 L56 45 L82 36 L112 24 L154 14 L198 13 L228 28 L248 34"
                fill="none"
                stroke="#2584F5"
                strokeWidth="2"
              />
              {/* ADX strength bar at bottom */}
              <line x1="10" y1="68" x2="250" y2="68" stroke="rgba(16,185,129,0.35)" strokeWidth="1" strokeDasharray="3 2" />
              <path
                d="M12 76 L46 74 L82 72 L106 60 L146 53 L192 56 L246 66"
                fill="none"
                stroke="#34D399"
                strokeWidth="1.6"
              />
              <circle cx="106" cy="27" r="3.4" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="112" y="25" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY (ADX&gt;20)
              </text>
              <circle cx="222" cy="24" r="3.2" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
            </>
          )}

          {schematicKey === "stochastic" && (
            <>
              {/* %K / %D Bands */}
              <rect x="10" y="64" width="240" height="16" fill="rgba(16,185,129,0.09)" rx="2" />
              <rect x="10" y="12" width="240" height="14" fill="rgba(244,63,94,0.09)" rx="2" />
              <text x="230" y="21" fill="#FDA4AF" fontSize="7" fontFamily="monospace">
                75
              </text>
              <text x="230" y="75" fill="#34D399" fontSize="7" fontFamily="monospace">
                25
              </text>
              {/* %K fast */}
              <path
                d="M14 44 L40 58 L64 74 L92 48 L124 20 L156 46 L184 72 L214 34 L242 22"
                fill="none"
                stroke="#2584F5"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* %D smooth */}
              <path
                d="M14 46 L44 54 L70 68 L98 50 L130 28 L160 44 L190 66 L220 38 L242 28"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              <circle cx="64" cy="74" r="3.3" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="72" y="76" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY %K&lt;25
              </text>
              <circle cx="124" cy="20" r="3.3" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="131" y="22" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                EXIT
              </text>
            </>
          )}

          {schematicKey === "vol-capped" && (
            <>
              {/* High volatility danger zone */}
              <rect x="156" y="10" width="64" height="68" fill="rgba(244,63,94,0.12)" rx="4" />
              <text x="163" y="21" fill="#FDA4AF" fontSize="7" fontFamily="monospace" fontWeight="600">
                σ &gt; CAP (CASH)
              </text>
              {/* EMA trend */}
              <path
                d="M12 66 C48 58, 92 40, 146 28 C176 22, 194 54, 214 38 L248 26"
                fill="none"
                stroke="#2584F5"
                strokeWidth="2"
              />
              {/* Vol ceiling dashed */}
              <line x1="10" y1="62" x2="250" y2="62" stroke="rgba(245,158,11,0.55)" strokeWidth="1" strokeDasharray="3 3" />
              <path
                d="M12 74 L58 72 L106 70 L146 66 L172 44 L196 42 L222 68 L248 72"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.5"
              />
              <circle cx="62" cy="52" r="3.3" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="20" y="46" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                LONG (CALM)
              </text>
              <circle cx="156" cy="31" r="3.3" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
            </>
          )}

          {schematicKey === "zscore" && (
            <>
              {/* Mean = 0 & +-1.5σ rails */}
              <line x1="10" y1="44" x2="250" y2="44" stroke="rgba(184,217,248,0.4)" strokeWidth="1.1" strokeDasharray="4 3" />
              <line x1="10" y1="18" x2="250" y2="18" stroke="rgba(244,63,94,0.35)" strokeWidth="1" strokeDasharray="2 3" />
              <line x1="10" y1="70" x2="250" y2="70" stroke="rgba(16,185,129,0.45)" strokeWidth="1" strokeDasharray="2 3" />
              <text x="12" y="15" fill="#FDA4AF" fontSize="7" fontFamily="monospace">
                +1.5σ
              </text>
              <text x="12" y="41" fill="#94A3B8" fontSize="7" fontFamily="monospace">
                μ (Z=0)
              </text>
              <text x="12" y="79" fill="#34D399" fontSize="7" fontFamily="monospace">
                -1.5σ
              </text>
              {/* Standardized Z-Score path */}
              <path
                d="M14 44 L44 36 L74 56 L98 76 L130 52 L156 32 L188 46 L216 72 L246 38"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="98" cy="76" r="3.4" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="104" y="80" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BUY Z&lt;-1.5
              </text>
              <circle cx="156" cy="32" r="3.4" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="162" y="29" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                EXIT Z&gt;0.5
              </text>
            </>
          )}

          {schematicKey === "donchian" && (
            <>
              {/* Stepped N-day high / M-day low channel */}
              <path
                d="M10 38 H82 V24 H178 V18 H250"
                fill="none"
                stroke="rgba(37,132,245,0.65)"
                strokeWidth="1.4"
              />
              <path
                d="M10 68 H110 V54 H196 V60 H250"
                fill="none"
                stroke="rgba(244,63,94,0.55)"
                strokeWidth="1.4"
              />
              {/* Price breakout */}
              <path
                d="M10 56 L42 46 L68 52 L84 36 L112 24 L152 22 L178 18 L202 44 L220 60 L248 56"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="84" cy="36" r="3.4" fill="#10B981" stroke="#0B0F14" strokeWidth="1" />
              <text x="89" y="33" fill="#34D399" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                BREAKOUT
              </text>
              <circle cx="220" cy="60" r="3.4" fill="#F43F5E" stroke="#0B0F14" strokeWidth="1" />
              <text x="192" y="74" fill="#FDA4AF" fontSize="7.5" fontFamily="monospace" fontWeight="600">
                TRAIL EXIT
              </text>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
