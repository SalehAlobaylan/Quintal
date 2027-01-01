import type { SchematicKind } from "@/explain/registry";

interface ConceptSchematicProps {
  kind: SchematicKind;
  isAr: boolean;
}

export function ConceptSchematic({ kind, isAr }: ConceptSchematicProps) {
  return (
    <div
      dir="ltr"
      className="overflow-hidden rounded-xl border border-q-slate/80 bg-gradient-to-b from-q-canvas/90 to-q-surface p-2"
    >
      <svg
        viewBox="0 0 260 92"
        style={{ direction: "ltr" }}
        className="h-[84px] w-full select-none"
        aria-hidden="true"
      >
        {kind === "candlestick" && (
          <g>
            {/* Bullish Candle */}
            <line x1="68" y1="12" x2="68" y2="78" stroke="#0E8F63" strokeWidth="2" />
            <rect x="57" y="28" width="22" height="34" rx="4" fill="#0E8F63" />
            <text x="16" y="16" className="fill-q-inkSecondary font-mono text-[8.5px]">High</text>
            <line x1="40" y1="13" x2="63" y2="13" stroke="#94A3B8" strokeDasharray="2 2" />
            <text x="12" y="34" className="fill-q-positive font-mono text-[8.5px] font-semibold">Close</text>
            <text x="16" y="62" className="fill-q-inkSecondary font-mono text-[8.5px]">Open</text>
            <text x="18" y="81" className="fill-q-inkSecondary font-mono text-[8.5px]">Low</text>
            <text x="68" y="89" textAnchor="middle" className="fill-q-positive text-[8px] font-semibold">
              {isAr ? "صاعدة" : "Bullish"}
            </text>

            {/* Divider */}
            <line x1="132" y1="14" x2="132" y2="78" stroke="#CDDCE8" strokeDasharray="3 3" />

            {/* Bearish Candle */}
            <line x1="184" y1="14" x2="184" y2="78" stroke="#CF3434" strokeWidth="2" />
            <rect x="173" y="26" width="22" height="34" rx="4" fill="#CF3434" />
            <text x="204" y="31" className="fill-q-inkSecondary font-mono text-[8.5px]">Open</text>
            <text x="204" y="60" className="fill-q-negative font-mono text-[8.5px] font-semibold">Close</text>
            <text x="184" y="89" textAnchor="middle" className="fill-q-negative text-[8px] font-semibold">
              {isAr ? "هابطة" : "Bearish"}
            </text>
          </g>
        )}

        {kind === "rrg" && (
          <g>
            <rect x="20" y="8" width="110" height="38" fill="#EAF4FF" opacity="0.8" />
            <rect x="130" y="8" width="110" height="38" fill="#D8F3E8" opacity="0.7" />
            <rect x="20" y="46" width="110" height="38" fill="#FCE8E8" opacity="0.7" />
            <rect x="130" y="46" width="110" height="38" fill="#FEF3C7" opacity="0.65" />
            <line x1="130" y1="8" x2="130" y2="84" stroke="#0B0F14" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
            <line x1="20" y1="46" x2="240" y2="46" stroke="#0B0F14" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
            <text x="26" y="20" className="fill-q-azureDeep font-mono text-[7.5px] font-semibold">Improving</text>
            <text x="234" y="20" textAnchor="end" className="fill-q-positive font-mono text-[7.5px] font-semibold">Leading</text>
            <text x="26" y="79" className="fill-q-negative font-mono text-[7.5px] font-semibold">Lagging</text>
            <text x="234" y="79" textAnchor="end" className="fill-q-warning font-mono text-[7.5px] font-semibold">Weakening</text>
            {/* Clockwise Comet Trail */}
            <path d="M 86 38 Q 124 18 176 26" fill="none" stroke="#2584F5" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="86" cy="38" r="2.2" fill="#94A3B8" />
            <circle cx="114" cy="27" r="2.6" fill="#64748B" />
            <circle cx="146" cy="23" r="3" fill="#2584F5" opacity="0.7" />
            <circle cx="176" cy="26" r="5" fill="#2584F5" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        )}

        {kind === "mst" && (
          <g>
            {/* Strong backbone links */}
            <line x1="130" y1="46" x2="64" y2="26" stroke="#2584F5" strokeWidth="3" />
            <line x1="130" y1="46" x2="196" y2="28" stroke="#2584F5" strokeWidth="2.6" />
            <line x1="130" y1="46" x2="78" y2="74" stroke="#0B0F14" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.5" />
            <line x1="196" y1="28" x2="218" y2="72" stroke="#0B0F14" strokeWidth="2" />
            {/* Rho badges */}
            <rect x="82" y="26" width="32" height="13" rx="6" fill="#F4F9FF" stroke="#2584F5" strokeWidth="0.8" />
            <text x="98" y="35" textAnchor="middle" className="fill-q-azureDeep font-mono text-[7.5px] font-semibold">ρ 0.84</text>
            <rect x="150" y="28" width="32" height="13" rx="6" fill="#F4F9FF" stroke="#2584F5" strokeWidth="0.8" />
            <text x="166" y="37" textAnchor="middle" className="fill-q-azureDeep font-mono text-[7.5px] font-semibold">ρ 0.78</text>
            {/* Nodes */}
            <circle cx="130" cy="46" r="11" fill="#2584F5" />
            <text x="130" y="49" textAnchor="middle" className="fill-white font-mono text-[7.5px] font-semibold">HUB</text>
            <circle cx="64" cy="26" r="8" fill="#0B0F14" />
            <circle cx="196" cy="28" r="8" fill="#0B0F14" />
            <circle cx="78" cy="74" r="6.5" fill="#64748B" />
            <circle cx="218" cy="72" r="7" fill="#0B0F14" />
          </g>
        )}

        {kind === "beeswarm" && (
          <g>
            <line x1="20" y1="74" x2="240" y2="74" stroke="#CDDCE8" strokeWidth="1.2" />
            <line x1="108" y1="16" x2="108" y2="74" stroke="#0B0F14" strokeDasharray="3 3" opacity="0.35" />
            <line x1="154" y1="20" x2="154" y2="74" stroke="#2584F5" strokeWidth="1.4" strokeDasharray="2 2" />
            <rect x="128" y="6" width="52" height="14" rx="7" fill="#0B0F14" />
            <text x="154" y="15.5" textAnchor="middle" className="fill-q-powder font-mono text-[7.5px]">Median</text>
            <circle cx="56" cy="48" r="11" fill="#CF3434" opacity="0.9" />
            <circle cx="122" cy="48" r="12" fill="#0E8F63" stroke="#2584F5" strokeWidth="2" />
            <circle cx="154" cy="48" r="10" fill="#0E8F63" opacity="0.88" />
            <circle cx="204" cy="48" r="12" fill="#0E8F63" opacity="0.95" />
            <text x="108" y="86" textAnchor="middle" className="fill-q-inkSecondary font-mono text-[8px]">0%</text>
            <text x="26" y="86" className="fill-q-negative font-mono text-[8px]">-6%</text>
            <text x="234" y="86" textAnchor="end" className="fill-q-positive font-mono text-[8px]">+9%</text>
          </g>
        )}

        {kind === "volume_profile" && (
          <g>
            {/* Value Area Band */}
            <rect x="24" y="24" width="212" height="40" rx="4" fill="#EAF4FF" opacity="0.85" />
            <line x1="24" y1="24" x2="236" y2="24" stroke="#2584F5" strokeWidth="0.8" strokeDasharray="3 2" />
            <line x1="24" y1="64" x2="236" y2="64" stroke="#2584F5" strokeWidth="0.8" strokeDasharray="3 2" />
            {/* Horizontal Volume Bars */}
            {[
              { y: 12, w: 38, poc: false },
              { y: 26, w: 78, poc: false },
              { y: 38, w: 146, poc: true },
              { y: 50, w: 96, poc: false },
              { y: 66, w: 46, poc: false },
            ].map((b, i) => (
              <rect
                key={i}
                x="28"
                y={b.y}
                width={b.w}
                height="9"
                rx="3"
                fill={b.poc ? "#2584F5" : "#0B0F14"}
                opacity={b.poc ? 1 : 0.72}
              />
            ))}
            <text x="180" y="45" className="fill-q-azureDeep font-mono text-[8.5px] font-bold">← POC</text>
            <text x="234" y="20" textAnchor="end" className="fill-q-inkSecondary font-mono text-[7.5px]">VAH (70% VA)</text>
            <text x="234" y="76" textAnchor="end" className="fill-q-inkSecondary font-mono text-[7.5px]">VAL</text>
          </g>
        )}

        {kind === "drawdown" && (
          <g>
            {/* Peak-to-trough shaded area */}
            <path d="M 88 22 L 154 68 L 154 22 Z" fill="#FCE8E8" opacity="0.85" />
            <line x1="88" y1="22" x2="236" y2="22" stroke="#0E8F63" strokeWidth="1" strokeDasharray="3 3" />
            <path
              d="M 20 62 Q 56 36 88 22 Q 118 46 154 68 Q 192 48 232 20"
              fill="none"
              stroke="#0B0F14"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="88" cy="22" r="4" fill="#2584F5" />
            <circle cx="154" cy="68" r="4.5" fill="#CF3434" />
            <line x1="154" y1="24" x2="154" y2="63" stroke="#CF3434" strokeWidth="1.4" strokeDasharray="2 2" />
            <text x="88" y="14" textAnchor="middle" className="fill-q-azureDeep font-mono text-[8px] font-semibold">Peak</text>
            <text x="154" y="83" textAnchor="middle" className="fill-q-negative font-mono text-[8px] font-semibold">Trough (-MDD)</text>
            <text x="226" y="14" textAnchor="end" className="fill-q-positive font-mono text-[7.5px]">Recovery</text>
          </g>
        )}

        {kind === "macro_clock" && (
          <g>
            <circle cx="130" cy="46" r="34" fill="#EAF4FF" opacity="0.7" stroke="#2584F5" strokeWidth="1.2" />
            <line x1="130" y1="12" x2="130" y2="80" stroke="#0B0F14" strokeDasharray="2 2" opacity="0.35" />
            <line x1="96" y1="46" x2="164" y2="46" stroke="#0B0F14" strokeDasharray="2 2" opacity="0.35" />
            <line x1="130" y1="46" x2="152" y2="28" stroke="#2584F5" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="130" cy="46" r="3.5" fill="#0B0F14" />
            <circle cx="152" cy="28" r="4" fill="#0E8F63" />
            <text x="84" y="28" textAnchor="end" className="fill-q-inkSecondary font-mono text-[7.5px]">Easing</text>
            <text x="176" y="28" className="fill-q-positive font-mono text-[7.5px] font-semibold">Expansion</text>
            <text x="84" y="68" textAnchor="end" className="fill-q-negative font-mono text-[7.5px]">Slowdown</text>
            <text x="176" y="68" className="fill-q-warning font-mono text-[7.5px]">Tightening</text>
          </g>
        )}

        {kind === "sharpe" && (
          <g>
            {/* High Sharpe smooth emerald line */}
            <path
              d="M 22 70 Q 82 54 142 38 T 238 18"
              fill="none"
              stroke="#0E8F63"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Low Sharpe jagged amber line */}
            <path
              d="M 22 70 L 52 44 L 78 68 L 112 28 L 146 62 L 182 22 L 210 50 L 238 18"
              fill="none"
              stroke="#D97706"
              strokeWidth="1.6"
              strokeDasharray="3 2"
              strokeLinejoin="round"
            />
            <text x="32" y="20" className="fill-q-positive font-mono text-[8px] font-semibold">
              High Sharpe (Smooth)
            </text>
            <text x="236" y="84" textAnchor="end" className="fill-q-warning font-mono text-[8px]">
              Low Sharpe (Noisy)
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
