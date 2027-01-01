import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EquityPoint } from "@/api/client";

interface EquityChartProps {
  points: EquityPoint[];
  isAr: boolean;
}

export function EquityChart({ points, isAr }: EquityChartProps) {
  const data = points.map((p) => ({
    date: p.ts.slice(0, 10),
    equity: p.equity,
    benchmark: p.benchmark_equity,
    drawdown: -Math.abs(p.drawdown_pct),
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="q-card p-5 lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="q-eyebrow">
            {isAr
              ? "منحنى رأس المال وتباين المؤشر المرجعي"
              : "Equity Curve & Benchmark Divergence"}
          </span>
          <div className="flex items-center gap-4 text-xs font-medium text-q-inkSecondary">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-q-azure" />
              {isAr ? "استراتيجية قنطار" : "Quintal Strategy"}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-q-obsidian" />
              {isAr ? "المؤشر المرجعي" : "Benchmark"}
            </span>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data}>
              <defs>
                <linearGradient id="quintalAzureEq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2584F5" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#2584F5" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                stroke="#CDDCE8"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                axisLine={{ stroke: "#CDDCE8" }}
                tickLine={false}
                minTickGap={30}
              />
              <YAxis
                tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0B0F14",
                  border: "1px solid #233040",
                  borderRadius: "12px",
                  color: "#F4F9FF",
                  fontSize: 12,
                  fontFamily: "IBM Plex Mono",
                }}
                labelStyle={{ color: "#B8D9F8", marginBottom: 4 }}
              />
              <Area
                type="monotone"
                dataKey="equity"
                stroke="#2584F5"
                strokeWidth={2.2}
                fill="url(#quintalAzureEq)"
                name={isAr ? "رأس المال" : "Strategy Equity"}
              />
              <Line
                type="monotone"
                dataKey="benchmark"
                stroke="#0B0F14"
                strokeWidth={1.75}
                dot={false}
                name={isAr ? "المؤشر" : "Benchmark"}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="q-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <span className="q-eyebrow">
            {isAr ? "التراجع الأقصى (Drawdown %)" : "Underwater Drawdown (%)"}
          </span>
          <span className="rounded-full bg-q-negativeBg px-2 py-0.5 font-mono text-[10px] font-medium text-q-negative">
            RISK
          </span>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="quintalDd" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#CF3434" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#CF3434" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                stroke="#CDDCE8"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                axisLine={{ stroke: "#CDDCE8" }}
                tickLine={false}
                minTickGap={40}
              />
              <YAxis
                tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0B0F14",
                  border: "1px solid #233040",
                  borderRadius: "12px",
                  color: "#F4F9FF",
                  fontSize: 12,
                  fontFamily: "IBM Plex Mono",
                }}
              />
              <Area
                type="monotone"
                dataKey="drawdown"
                stroke="#CF3434"
                strokeWidth={1.8}
                fill="url(#quintalDd)"
                name="Drawdown %"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
