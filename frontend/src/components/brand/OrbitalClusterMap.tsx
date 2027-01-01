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

  // Generous 920x336 scientific canvas with wide horizontal margins so labels never clip
  const cx = 460;
  const cy = 162;
  const presets = [
    { x: 268, y: 92, align: "end" as const, dx: -52 },
    { x: 646, y: 88, align: "start" as const, dx: 52 },
    { x: 282, y: 234, align: "end" as const, dx: -48 },
    { x: 668, y: 186, align: "start" as const, dx: 48 },
    { x: 562, y: 262, align: "start" as const, dx: 42 },
    { x: 210, y: 164, align: "end" as const, dx: -42 },
  ];

  const visibleNodes = nodes.slice(0, 6);
  const clipLabel = (s: string, max = 26) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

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

      <div
        dir="ltr"
        className="relative w-full overflow-hidden rounded-inner bg-gradient-to-b from-q-surface to-q-canvas/70"
      >
        <svg
          style={{ direction: "ltr" }}
          viewBox="0 0 920 336"
          className="h-auto w-full select-none"
          role="img"
          aria-label={title}
        >
          {/* Ambient soft micro-particles (biopharma scientific research DNA) */}
          {[
            [366, 46, 8],
            [534, 42, 10],
            [356, 282, 9],
            [548, 178, 8],
            [395, 118, 6],
            [512, 232, 7],
            [188, 134, 6],
            [738, 120, 7],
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
            const pos = presets[idx] ?? {
              x: 240 + idx * 90,
              y: 162,
              align: "start" as const,
              dx: 40,
            };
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
                  {clipLabel(node.label)}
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
