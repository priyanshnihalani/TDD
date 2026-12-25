import { Activity, AlertCircle, Compass, DollarSign, Network, Play } from 'lucide-react';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';

export function DashboardOverview() {
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);
  const validationIssues = useArchitectureStore((s) => s.validationIssues);
  const pricingProfileId = useArchitectureStore((s) => s.pricingProfileId);
  const pricingProfiles = useArchitectureStore((s) => s.pricingProfiles);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);

  const trafficProfile = useSimulationStore((s) => s.trafficProfile);
  const result = useSimulationStore((s) => s.result);
  const executeSimulation = useSimulationStore((s) => s.executeSimulation);

  const cost = calculateArchitectureCost(
    nodes,
    pricingProfiles[pricingProfileId],
    result?.summary.avgThroughputRps ?? trafficProfile.requestsPerSecond,
    trafficProfile.avgPayloadKb
  );

  const errors = validationIssues.filter((i) => i.severity === 'error').length;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Workspace Overview — {architectureName}
          </h1>
          <p className="text-xs text-slate-500">
            Design it. Stress it. Break it. Optimize it.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('builder')}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <Network className="h-3.5 w-3.5" />
            Open Canvas
          </button>
          <button
            type="button"
            onClick={() => {
              executeSimulation();
              setActiveSection('simulations');
            }}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Run Simulation
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Components & Edges</span>
            <Network className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {nodes.length} <span className="text-sm font-normal text-slate-400">nodes</span> · {edges.length} <span className="text-sm font-normal text-slate-400">edges</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Estimated Monthly Cost</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            ${cost.totalMonthlyUsd.toFixed(2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">{cost.profileName}</div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Validation Health</span>
            <AlertCircle className={`h-4 w-4 ${errors > 0 ? 'text-red-500' : 'text-emerald-600'}`} />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {errors === 0 ? 'Valid' : `${errors} Error(s)`}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {validationIssues.length} total check(s)
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Last Simulation</span>
            <Activity className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {result ? `${result.summary.p95LatencyMs.toFixed(0)}ms` : 'Not Run'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {result
              ? `${result.summary.overallErrorRatePercent.toFixed(2)}% errors · ${result.summary.survived ? 'Survived' : 'Failed'}`
              : 'Click Run Simulation to test'}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveSection('scenarios')}
          className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-blue-300 transition-colors"
        >
          <Compass className="h-5 w-5 shrink-0 text-blue-600 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-slate-900">Explore 8 System Scenarios</div>
            <div className="mt-0.5 text-xs text-slate-500">
              Load URL Shortener, E-Commerce, Social Feed, Ride Booking, and more.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('simulations')}
          className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-blue-300 transition-colors"
        >
          <Activity className="h-5 w-5 shrink-0 text-indigo-600 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-slate-900">Chaos & A/B Comparison</div>
            <div className="mt-0.5 text-xs text-slate-500">
              Inject crashes, latency, or traffic spikes and compare two designs side-by-side.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('cost')}
          className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left hover:border-blue-300 transition-colors"
        >
          <DollarSign className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-slate-900">Cost Explorer</div>
            <div className="mt-0.5 text-xs text-slate-500">
              Switch between Generic, AWS-style, and GCP-style illustrative pricing profiles.
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}
