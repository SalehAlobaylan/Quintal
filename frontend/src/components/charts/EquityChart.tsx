import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ComposedChart,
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
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-2">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-300">
            {isAr ? "منحنى رأس المال مقابل المؤشر" : "Equity Curve vs. Benchmark"}
          </span>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" />
              {isAr ? "الاستراتيجية" : "Strategy"}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              {isAr ? "المؤشر المرجعي" : "Benchmark"}
            </span>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data}>
              <defs>
                <linearGradient id="quintalEq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1F293B" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#64748B", fontSize: 10 }} minTickGap={30} />
              <YAxis
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#090C12",
                  borderColor: "#1F293B",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="equity"
                stroke="#38BDF8"
                strokeWidth={2}
                fill="url(#quintalEq)"
                name={isAr ? "رأس المال" : "Equity"}
              />
              <Line
                type="monotone"
                dataKey="benchmark"
                stroke="#64748B"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                name={isAr ? "المؤشر" : "Benchmark"}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
          {isAr ? "التراجع (Drawdown %)" : "Underwater Drawdown (%)"}
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1F293B" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: "#64748B", fontSize: 10 }} minTickGap={40} />
              <YAxis
                tick={{ fill: "#64748B", fontSize: 10 }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#090C12",
                  borderColor: "#1F293B",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="drawdown"
                stroke="#F43F5E"
                fill="#F43F5E"
                fillOpacity={0.2}
                name="Drawdown %"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
