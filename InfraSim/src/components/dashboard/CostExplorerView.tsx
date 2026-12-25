import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DollarSign, Info } from 'lucide-react';
import type { PricingProviderId, PricingRates } from '@shared/types';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';

const RATE_LABELS: { key: keyof PricingRates; label: string }[] = [
  { key: 'loadBalancerPerInstanceMonthly', label: 'Load Balancer ($/instance/mo)' },
  { key: 'appServerPerCoreMonthly', label: 'App Server ($/vCPU/mo)' },
  { key: 'appServerPerGbRamMonthly', label: 'App Server ($/GB RAM/mo)' },
  { key: 'redisPerGbMonthly', label: 'Redis Cache ($/GB/mo)' },
  { key: 'postgresPerCoreMonthly', label: 'PostgreSQL ($/vCPU/mo)' },
  { key: 'postgresPerGbRamMonthly', label: 'PostgreSQL ($/GB RAM/mo)' },
  { key: 'postgresPerGbStorageMonthly', label: 'DB Storage ($/GB/mo)' },
  { key: 'cdnBaseMonthly', label: 'CDN Base ($/mo)' },
  { key: 'dataTransferPerGbUsd', label: 'Data Transfer ($/GB)' },
];

export function CostExplorerView() {
  const nodes = useArchitectureStore((s) => s.nodes);
  const pricingProfileId = useArchitectureStore((s) => s.pricingProfileId);
  const pricingProfiles = useArchitectureStore((s) => s.pricingProfiles);
  const setPricingProfileId = useArchitectureStore((s) => s.setPricingProfileId);
  const updatePricingProfileRate = useArchitectureStore((s) => s.updatePricingProfileRate);

  const trafficProfile = useSimulationStore((s) => s.trafficProfile);
  const result = useSimulationStore((s) => s.result);

  const activeProfile = pricingProfiles[pricingProfileId];
  const avgRps = result?.summary.avgThroughputRps ?? trafficProfile.requestsPerSecond;
  const estimate = calculateArchitectureCost(
    nodes,
    activeProfile,
    avgRps,
    trafficProfile.avgPayloadKb,
    result?.summary.avgThroughputRps
  );

  const categoryData = [
    { name: 'Compute', cost: estimate.computeMonthlyUsd },
    { name: 'Database', cost: estimate.databaseMonthlyUsd },
    { name: 'Storage', cost: estimate.storageMonthlyUsd },
    { name: 'Caching', cost: estimate.cachingMonthlyUsd },
    { name: 'Networking', cost: estimate.networkingMonthlyUsd },
    { name: 'Messaging', cost: estimate.messagingMonthlyUsd },
    { name: 'Transfer', cost: estimate.estimatedDataTransferMonthlyUsd },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Infrastructure Cost Explorer</h1>
          <p className="text-xs text-slate-500">
            Estimate monthly, annual, and per-request costs using configurable illustrative pricing profiles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Pricing Profile:</span>
          <select
            value={pricingProfileId}
            onChange={(e) => setPricingProfileId(e.target.value as PricingProviderId)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
          >
            {Object.values(pricingProfiles).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (v{p.version})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Illustrative Notice */}
      <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
        <Info className="h-4 w-4 shrink-0 text-blue-600" />
        <span>
          <strong>{activeProfile.name}</strong> (v{activeProfile.version}, updated{' '}
          {activeProfile.updatedAt.slice(0, 10)}): {activeProfile.description} All rates are editable below.
        </span>
      </div>

      {/* Top Cost KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <DollarSign className="h-3.5 w-3.5" />
            Estimated Monthly
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            ${estimate.totalMonthlyUsd.toFixed(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Estimated Annual</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            ${estimate.totalAnnualUsd.toFixed(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Cost per 1M Requests</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {estimate.costPerMillionRequestsUsd !== null
              ? `$${estimate.costPerMillionRequestsUsd.toFixed(4)}`
              : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Data Transfer (Est.)</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            ${estimate.estimatedDataTransferMonthlyUsd.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category Bar Chart */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Monthly Cost by Category (USD)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => `$${val.toFixed(2)}`} />
                <Bar dataKey="cost" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Editable Rates */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Customize Illustrative Unit Rates
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {RATE_LABELS.map(({ key, label }) => (
              <div key={key}>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {label}
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={activeProfile.rates[key]}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val)) {
                      updatePricingProfileRate(pricingProfileId, key, val);
                    }
                  }}
                  className="w-full rounded border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Per-Node Cost Breakdown */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Component Cost Breakdown
        </h3>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-4 font-medium">Component</th>
              <th className="py-2 pr-4 font-medium">Configuration Details</th>
              <th className="py-2 pr-4 font-medium">Monthly</th>
              <th className="py-2 font-medium">Annual</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {estimate.nodeCosts.map((nc) => (
              <tr key={nc.nodeId}>
                <td className="py-2 pr-4 font-medium text-slate-900">{nc.nodeName}</td>
                <td className="py-2 pr-4 text-slate-500">{nc.details}</td>
                <td className="py-2 pr-4 font-mono">${nc.monthlyCostUsd.toFixed(2)}</td>
                <td className="py-2 font-mono">${nc.annualCostUsd.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
