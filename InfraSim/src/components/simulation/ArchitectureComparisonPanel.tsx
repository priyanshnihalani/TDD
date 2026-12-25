import { useState } from 'react';
import { GitCompare, Play } from 'lucide-react';
import type { ArchitectureGraph, AppServerConfig, PostgresDbConfig } from '@shared/types';
import { cloneDefaultConfig } from '@shared/validators';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';

function buildBaselineNoCacheArch(baseName: string): ArchitectureGraph {
  return {
    id: 'compare-baseline-no-cache',
    name: `${baseName} (No Cache, 1 App)`,
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        id: 'cmp-lb',
        type: 'load_balancer',
        position: { x: 0, y: 0 },
        data: {
          id: 'cmp-lb',
          name: 'Load Balancer',
          type: 'load_balancer',
          config: cloneDefaultConfig('load_balancer'),
          healthStatus: 'healthy',
          capacityRps: 8000,
          estimatedMonthlyCost: 44,
        },
      },
      {
        id: 'cmp-app',
        type: 'app_server',
        position: { x: 250, y: 0 },
        data: {
          id: 'cmp-app',
          name: 'Single App Server',
          type: 'app_server',
          config: { ...(cloneDefaultConfig('app_server') as AppServerConfig), replicas: 1 },
          healthStatus: 'healthy',
          capacityRps: 600,
          estimatedMonthlyCost: 108,
        },
      },
      {
        id: 'cmp-pg',
        type: 'postgres_db',
        position: { x: 500, y: 0 },
        data: {
          id: 'cmp-pg',
          name: 'Single PostgreSQL',
          type: 'postgres_db',
          config: { ...(cloneDefaultConfig('postgres_db') as PostgresDbConfig), readReplicas: 0 },
          healthStatus: 'healthy',
          capacityRps: 1500,
          estimatedMonthlyCost: 268,
        },
      },
    ],
    edges: [
      { id: 'ce1', source: 'cmp-lb', target: 'cmp-app' },
      { id: 'ce2', source: 'cmp-app', target: 'cmp-pg' },
    ],
  };
}

export function ArchitectureComparisonPanel() {
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const comparison = useSimulationStore((s) => s.comparison);
  const runComparison = useSimulationStore((s) => s.runComparison);
  const [preset, setPreset] = useState<'no_cache_single' | 'scaled_cached'>('no_cache_single');

  const handleCompare = () => {
    if (preset === 'no_cache_single') {
      runComparison(buildBaselineNoCacheArch('Baseline'));
    } else {
      // Scaled 3-replica + Redis + 2 read replicas
      const scaled = buildBaselineNoCacheArch('Scaled + Cache');
      scaled.id = 'compare-scaled-cached';
      scaled.name = 'Scaled (3 Apps + Redis + 2 DB Replicas)';
      (scaled.nodes[1].data.config as AppServerConfig).replicas = 3;
      (scaled.nodes[2].data.config as PostgresDbConfig).readReplicas = 2;
      scaled.nodes.push({
        id: 'cmp-redis',
        type: 'redis_cache',
        position: { x: 380, y: -120 },
        data: {
          id: 'cmp-redis',
          name: 'Redis Cache',
          type: 'redis_cache',
          config: cloneDefaultConfig('redis_cache'),
          healthStatus: 'healthy',
          capacityRps: 20000,
          estimatedMonthlyCost: 56,
        },
      });
      scaled.edges.push(
        { id: 'ce3', source: 'cmp-app', target: 'cmp-redis' },
        { id: 'ce4', source: 'cmp-redis', target: 'cmp-pg' }
      );
      runComparison(scaled);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-blue-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Architecture A/B Comparison
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as typeof preset)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="no_cache_single">Compare vs: Single App + No Cache</option>
            <option value="scaled_cached">Compare vs: 3 Apps + Redis + 2 DB Replicas</option>
          </select>
          <button
            type="button"
            onClick={handleCompare}
            className="flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Play className="h-3.5 w-3.5" />
            Run Comparison
          </button>
        </div>
      </div>

      {comparison && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Metric</th>
                <th className="py-2 pr-4 font-semibold text-slate-900">
                  A: {architectureName}
                </th>
                <th className="py-2 font-semibold text-blue-700">
                  B: {comparison.archB.name}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">Avg Throughput</td>
                <td className="py-2 pr-4">{comparison.resultA.summary.avgThroughputRps.toFixed(1)} rps</td>
                <td className="py-2">{comparison.resultB.summary.avgThroughputRps.toFixed(1)} rps</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">P95 Latency</td>
                <td className="py-2 pr-4">{comparison.resultA.summary.p95LatencyMs.toFixed(1)} ms</td>
                <td className="py-2">{comparison.resultB.summary.p95LatencyMs.toFixed(1)} ms</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">Error Rate</td>
                <td className="py-2 pr-4">{comparison.resultA.summary.overallErrorRatePercent.toFixed(2)}%</td>
                <td className="py-2">{comparison.resultB.summary.overallErrorRatePercent.toFixed(2)}%</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">Survived Traffic</td>
                <td className="py-2 pr-4 font-sans">
                  {comparison.resultA.summary.survived ? '✅ Yes' : '❌ No'}
                </td>
                <td className="py-2 font-sans">
                  {comparison.resultB.summary.survived ? '✅ Yes' : '❌ No'}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">Monthly Cost (Est.)</td>
                <td className="py-2 pr-4">${comparison.costA.totalMonthlyUsd.toFixed(2)}/mo</td>
                <td className="py-2">${comparison.costB.totalMonthlyUsd.toFixed(2)}/mo</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-sans text-slate-600">Cost / 1M Requests</td>
                <td className="py-2 pr-4">
                  {comparison.costA.costPerMillionRequestsUsd !== null
                    ? `$${comparison.costA.costPerMillionRequestsUsd.toFixed(4)}`
                    : '—'}
                </td>
                <td className="py-2">
                  {comparison.costB.costPerMillionRequestsUsd !== null
                    ? `$${comparison.costB.costPerMillionRequestsUsd.toFixed(4)}`
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
