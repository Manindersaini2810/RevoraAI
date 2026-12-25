import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import { formatRupees } from "@/lib/utils";

const PIE_COLORS = ["#038a00", "#141413", "#f38b00", "#d7373c"];

function CustomTooltip({ active, payload, label, currency = false }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] border border-border bg-card px-3 py-2 shadow-lg text-xs">
      {label && <div className="font-medium text-foreground mb-1">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="font-mono font-medium text-foreground tabular-nums">
            {currency ? formatRupees(entry.value) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardCharts({ trendSeries = [], statusDistribution = [], failureReasons = [] }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Recovered vs At-Risk Line Chart */}
      <div className="card p-5 lg:col-span-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Recovered vs Revenue at Risk</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">7-day trajectory in INR (mock series)</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#cf4500] inline-block" />
              Recovered
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#777470] inline-block" />
              At risk
            </span>
          </div>
        </div>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendSeries} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                width={48}
              />
              <Tooltip content={<CustomTooltip currency />} />
              <Line type="monotone" dataKey="atRisk" name="At risk" stroke="#777470" strokeWidth={1.75} dot={{ r: 2.5 }} />
              <Line type="monotone" dataKey="recovered" name="Recovered" stroke="#cf4500" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status Donut */}
      <div className="card p-5 lg:col-span-3">
        <h2 className="text-sm font-semibold text-foreground">Payment Status Mix</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5 mb-3">Transactions by current state</p>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius={48}
                outerRadius={72}
                paddingAngle={3}
                stroke="var(--card)"
                strokeWidth={2}
              >
                {statusDistribution.map((_, idx) => (
                  <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2">
          {statusDistribution.map((d, idx) => (
            <div key={d.name} className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-muted-foreground truncate">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {d.name}
              </span>
              <span className="font-mono font-medium text-foreground tabular-nums">{d.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Failure Reasons Bar Chart */}
      <div className="card p-5 lg:col-span-3">
        <h2 className="text-sm font-semibold text-foreground">Failure Reasons</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5 mb-4">Count by decline code</p>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={failureReasons} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="reason"
                width={98}
                tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 14)}…` : v)}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name="Failures" fill="#cf4500" radius={[0, 6, 6, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
