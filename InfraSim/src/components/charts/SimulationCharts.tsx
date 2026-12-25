import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SimulationTick } from '@shared/types';

export function SimulationCharts({ ticks }: { ticks: SimulationTick[] }) {
  if (ticks.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Throughput / RPS Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Requests Per Second (Incoming vs Successful vs Failed)
        </h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={ticks}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="tick" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area
                type="monotone"
                dataKey="incomingRps"
                name="Incoming RPS"
                stroke="#64748b"
                fill="#e2e8f0"
                fillOpacity={0.4}
              />
              <Area
                type="monotone"
                dataKey="successfulRps"
                name="Successful RPS"
                stroke="#10b981"
                fill="#d1fae5"
                fillOpacity={0.5}
              />
              <Area
                type="monotone"
                dataKey="failedRps"
                name="Failed RPS"
                stroke="#ef4444"
                fill="#fee2e2"
                fillOpacity={0.6}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Latency Percentiles Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Latency Percentiles (ms)
        </h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ticks}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="tick" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="p50LatencyMs" name="P50" stroke="#3b82f6" dot={false} strokeWidth={1.8} />
              <Line type="monotone" dataKey="avgLatencyMs" name="Avg" stroke="#0ea5e9" dot={false} strokeWidth={1.8} />
              <Line type="monotone" dataKey="p95LatencyMs" name="P95" stroke="#f59e0b" dot={false} strokeWidth={1.8} />
              <Line type="monotone" dataKey="p99LatencyMs" name="P99" stroke="#ef4444" dot={false} strokeWidth={1.8} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CPU & Memory & DB Utilization */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Resource Utilization (%)
        </h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ticks}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="tick" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="avgCpuUtilization" name="Avg CPU %" stroke="#2563eb" dot={false} strokeWidth={1.8} />
              <Line type="monotone" dataKey="avgMemoryUtilization" name="Avg Mem %" stroke="#8b5cf6" dot={false} strokeWidth={1.8} />
              <Line type="monotone" dataKey="dbUtilization" name="Peak DB %" stroke="#10b981" dot={false} strokeWidth={1.8} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Error Rate & Queue Depth */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Error Rate (%) & Queue Depth
        </h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={ticks}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="tick" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="errorRatePercent"
                name="Error Rate %"
                stroke="#ef4444"
                dot={false}
                strokeWidth={2}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="queueDepth"
                name="Queue Depth"
                stroke="#f59e0b"
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
