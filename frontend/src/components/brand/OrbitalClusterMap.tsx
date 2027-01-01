import { useState } from "react";

export interface OrbitalNode {
  id: string;
  label: string;
  sublabel?: string;
  metric?: string;
  weight: number; // 0..1 relative scale
  highlight?: boolean;
}

interface OrbitalClusterMapProps {
  title: string;
  hubLabel: string;
  hubMetric?: string;
  nodes: OrbitalNode[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  badges?: string[];
}

/**
 * Signature Quintal Scientific Research Lab Orbital Cluster Visualization.
 * Spec: DESIGN.md §6.1 — Concentric Powder Sky halos, Electric Azure orbital rings, Deep Obsidian cores.
 */
export function OrbitalClusterMap({
  title,
  hubLabel,
  hubMetric,
  nodes,
  selectedId,
  onSelect,
  badges = [],
}: OrbitalClusterMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Deterministic radial coordinates around a 760x320 scientific canvas
  const cx = 360;
  const cy = 160;
  const presets = [
    { x: 170, y: 98, align: "end" as const, dx: -52 },
    { x: 560, y: 94, align: "start" as const, dx: 52 },
    { x: 192, y: 234, align: "end" as const, dx: -44 },
    { x: 598, y: 184, align: "start" as const, dx: 44 },
    { x: 486, y: 256, align: "start" as const, dx: 40 },
    { x: 102, y: 172, align: "end" as const, dx: -36 },
  ];

  const visibleNodes = nodes.slice(0, 6);

  return (
    <div className="q-card relative overflow-hidden p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="q-eyebrow">{title}</span>
        {badges.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {badges.map((b) => (
              <span
                key={b}
                className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-0.5 font-mono text-[10px] font-medium text-q-inkSecondary"
              >
                {b}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="relative w-full overflow-hidden rounded-inner bg-gradient-to-b from-q-surface to-q-canvas/70">
        <svg
          viewBox="0 0 760 320"
          className="h-auto w-full select-none"
          role="img"
          aria-label={title}
        >
          {/* Ambient soft micro-particles (biopharma scientific research DNA) */}
          {[
            [276, 48, 8],
            [426, 42, 10],
            [262, 278, 9],
            [438, 178, 8],
            [305, 118, 6],
            [412, 232, 7],
            [128, 134, 6],
            [640, 120, 7],
          ].map(([px, py, pr], i) => (
            <g key={i} opacity={0.55}>
              <circle cx={px} cy={py} r={pr} fill="#D6EAFF" />
              <circle cx={px} cy={py} r={pr * 0.36} fill="#7FB8F2" />
            </g>
          ))}

          {/* Central Liquidity / Research Hub */}
          <g>
            <circle cx={cx} cy={cy} r={82} fill="#EAF4FF" stroke="#B8D9F8" strokeWidth="1.2" />
            <circle cx={cx} cy={cy} r={62} fill="#DCECFD" opacity="0.65" />
            <circle cx={cx} cy={cy} r={42} fill="#B8D9F8" opacity="0.55" />
            {/* Inner cluster satellites */}
            {[
              [-24, -18, 7, "#2584F5"],
              [22, -22, 6, "#7FB8F2"],
              [-28, 16, 6, "#60A5FA"],
              [26, 18, 8, "#2584F5"],
              [4, -34, 5, "#0B0F14"],
              [-6, 30, 5, "#7FB8F2"],
            ].map(([ox, oy, or, fill], idx) => (
              <circle
                key={idx}
                cx={cx + Number(ox)}
                cy={cy + Number(oy)}
                r={Number(or)}
                fill={String(fill)}
                opacity="0.72"
              />
            ))}
            <circle cx={cx} cy={cy} r={11} fill="#2584F5" />
            <text
              x={cx}
              y={cy + 102}
              textAnchor="middle"
              className="fill-q-obsidian text-[11px] font-semibold"
            >
              {hubLabel}
            </text>
            {hubMetric && (
              <text
                x={cx}
                y={cy + 117}
                textAnchor="middle"
                className="fill-q-inkMuted font-mono text-[10px]"
              >
                {hubMetric}
              </text>
            )}
          </g>

          {/* Entity Orbital Nodes */}
          {visibleNodes.map((node, idx) => {
            const pos = presets[idx] ?? { x: 160 + idx * 90, y: 160, align: "start" as const, dx: 40 };
            const rOuter = 26 + Math.round(node.weight * 18);
            const rMid = Math.round(rOuter * 0.72);
            const rCore = Math.max(7, Math.round(rOuter * 0.28));
            const isSelected = selectedId === node.id;
            const isHovered = hoveredId === node.id;

            return (
              <g
                key={node.id}
                className={onSelect ? "cursor-pointer" : ""}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelect?.(node.id)}
              >
                {/* Faint radial tether to hub */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={isSelected || isHovered ? "#2584F5" : "#CDDCE8"}
                  strokeWidth={isSelected || isHovered ? 1.4 : 0.9}
                  strokeDasharray="3 4"
                  opacity={isSelected || isHovered ? 0.85 : 0.55}
                />

                {/* Concentric Scientific Halos */}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={rOuter + (isHovered || isSelected ? 4 : 0)}
                  fill={isSelected ? "#D6EAFF" : "#EAF4FF"}
                  stroke={isSelected || isHovered ? "#2584F5" : "#B8D9F8"}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={rMid}
                  fill="#B8D9F8"
                  opacity={isSelected || isHovered ? 0.78 : 0.58}
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={rCore}
                  fill={node.highlight || isSelected ? "#2584F5" : "#0B0F14"}
                />
                {/* Tiny orbital marker dot */}
                <circle
                  cx={pos.x + rOuter * 0.72}
                  cy={pos.y - rOuter * 0.52}
                  r={2.8}
                  fill="#2584F5"
                />

                {/* Label & Metric */}
                <text
                  x={pos.x + pos.dx}
                  y={pos.y - 3}
                  textAnchor={pos.align}
                  className="fill-q-obsidian text-[11px] font-semibold"
                >
                  {node.label}
                </text>
                {(node.sublabel || node.metric) && (
                  <text
                    x={pos.x + pos.dx}
                    y={pos.y + 12}
                    textAnchor={pos.align}
                    className="fill-q-inkSecondary font-mono text-[10px]"
                  >
                    {[node.metric, node.sublabel].filter(Boolean).join(" · ")}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
