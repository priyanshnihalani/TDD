import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Play,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AIReviewResponse, TrafficPattern } from '@shared/types';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';
import { useChallengeStore } from '@/stores/challengeStore';
import { SimulationCharts } from '@/components/charts/SimulationCharts';
import { FailureInjectionPanel } from '@/components/simulation/FailureInjectionPanel';
import { ArchitectureComparisonPanel } from '@/components/simulation/ArchitectureComparisonPanel';
import { requestAiArchitectureReview } from '@/services/apiClient';

export function SimulationsView() {
  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const pricingProfileId = useArchitectureStore((s) => s.pricingProfileId);
  const pricingProfiles = useArchitectureStore((s) => s.pricingProfiles);

  const trafficProfile = useSimulationStore((s) => s.trafficProfile);
  const failures = useSimulationStore((s) => s.failures);
  const result = useSimulationStore((s) => s.result);
  const currentTickIndex = useSimulationStore((s) => s.currentTickIndex);
  const updateTrafficProfile = useSimulationStore((s) => s.updateTrafficProfile);
  const executeSimulation = useSimulationStore((s) => s.executeSimulation);
  const activeScenarioId = useChallengeStore((s) => s.activeScenarioId);
  const lastEvaluation = useChallengeStore((s) => s.lastEvaluation);
  const verifyActiveChallenge = useChallengeStore((s) => s.verifyActiveChallenge);

  const [aiReview, setAiReview] = useState<AIReviewResponse | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const handleRunReview = async () => {
    setReviewLoading(true);
    try {
      const simResult = result ?? executeSimulation();
      const cost = calculateArchitectureCost(
        nodes,
        pricingProfiles[pricingProfileId],
        simResult.summary.avgThroughputRps,
        trafficProfile.avgPayloadKb,
        simResult.summary.avgThroughputRps
      );
      const review = await requestAiArchitectureReview({
        architectureName,
        nodes,
        edges,
        simulationResult: simResult,
        costEstimate: cost,
        failures,
      });
      setAiReview(review);
    } finally {
      setReviewLoading(false);
    }
  };

  const activeTick = result?.ticks[currentTickIndex] ?? result?.ticks[0];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      {/* Header + Traffic Profile Config */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Traffic Simulation & Analytics
          </h1>
          <p className="text-xs text-slate-500">
            Configure traffic patterns, inject failures, and inspect deterministic simulation metrics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeScenarioId && (
            <button
              type="button"
              onClick={verifyActiveChallenge}
              className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Verify Challenge SLA</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRunReview}
            disabled={reviewLoading}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>{reviewLoading ? 'Reviewing...' : 'AI Architecture Review'}</span>
          </button>
          <button
            type="button"
            onClick={executeSimulation}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Run Simulation</span>
          </button>
        </div>
      </div>

      {/* Traffic Profile Form */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Traffic Profile Configuration
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Base RPS
            </label>
            <input
              type="number"
              min={10}
              step={100}
              value={trafficProfile.requestsPerSecond}
              onChange={(e) =>
                updateTrafficProfile({ requestsPerSecond: Math.max(1, Number(e.target.value)) })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Concurrent Users
            </label>
            <input
              type="number"
              min={1}
              step={50}
              value={trafficProfile.concurrentUsers}
              onChange={(e) =>
                updateTrafficProfile({ concurrentUsers: Math.max(1, Number(e.target.value)) })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Duration (sec)
            </label>
            <input
              type="number"
              min={5}
              max={300}
              value={trafficProfile.durationSeconds}
              onChange={(e) =>
                updateTrafficProfile({
                  durationSeconds: Math.min(300, Math.max(5, Number(e.target.value))),
                })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Pattern
            </label>
            <select
              value={trafficProfile.pattern}
              onChange={(e) =>
                updateTrafficProfile({ pattern: e.target.value as TrafficPattern })
              }
              className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
            >
              <option value="constant">Constant</option>
              <option value="gradual_ramp">Gradual Ramp</option>
              <option value="sudden_spike">Sudden Spike</option>
              <option value="daily_cycle">Daily Cycle</option>
              <option value="random">Random (Seeded)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Read Fraction
            </label>
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={trafficProfile.readWriteRatio}
              onChange={(e) =>
                updateTrafficProfile({
                  readWriteRatio: Math.min(1, Math.max(0, Number(e.target.value))),
                })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Spike Multiplier
            </label>
            <input
              type="number"
              min={1}
              max={20}
              step={0.5}
              value={trafficProfile.spikeMultiplier}
              onChange={(e) =>
                updateTrafficProfile({ spikeMultiplier: Math.max(1, Number(e.target.value)) })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Hot-Key Skew
            </label>
            <input
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={trafficProfile.hotKeySkew ?? 0}
              onChange={(e) =>
                updateTrafficProfile({
                  hotKeySkew: Math.min(1, Math.max(0, Number(e.target.value))),
                })
              }
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Seed
            </label>
            <input
              type="number"
              value={trafficProfile.seed}
              onChange={(e) => updateTrafficProfile({ seed: Number(e.target.value) || 42 })}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
        </div>
      </div>

      {/* Failure Injection */}
      <FailureInjectionPanel />

      {/* Challenge Evaluation Scorecard */}
      {lastEvaluation && (
        <div
          className={`rounded-lg border p-4 space-y-3 ${
            lastEvaluation.passed
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-amber-200 bg-amber-50/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-900">
              Challenge Result: {lastEvaluation.scenarioTitle} —{' '}
              {lastEvaluation.passed ? 'PASSED' : 'NEEDS TUNING'} ({lastEvaluation.score}%)
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {lastEvaluation.checks.map((chk) => (
              <div
                key={chk.label}
                className="rounded border border-slate-200 bg-white p-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">{chk.label}</span>
                  <span className={chk.passed ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                    {chk.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-900">
                  {chk.actual} <span className="text-slate-400">(target {chk.target})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simulation Output */}
      {!result ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <Activity className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-2 text-sm font-semibold text-slate-800">
            No Simulation Run Yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Click <strong>Run Simulation</strong> above to execute the deterministic engine on your architecture.
          </p>
        </div>
      ) : (
        <>
          {/* Disclaimer Banner */}
          <div className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-800">
            <span>{result.disclaimer}</span>
            <span className="font-mono text-[11px] text-blue-600">
              {result.ticks.length}s simulated
            </span>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Total Requests</div>
              <div className="mt-1 text-lg font-semibold font-mono text-slate-900">
                {result.summary.totalRequests.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {result.summary.avgThroughputRps.toFixed(0)} avg rps
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Error Rate</div>
              <div
                className={`mt-1 text-lg font-semibold font-mono ${
                  result.summary.overallErrorRatePercent > 5
                    ? 'text-red-600'
                    : result.summary.overallErrorRatePercent > 0
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {result.summary.overallErrorRatePercent.toFixed(2)}%
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {result.summary.failedRequests.toLocaleString()} failed
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">P50 / P95 Latency</div>
              <div className="mt-1 text-lg font-semibold font-mono text-slate-900">
                {result.summary.p50LatencyMs.toFixed(0)} / {result.summary.p95LatencyMs.toFixed(0)}ms
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                P99: {result.summary.p99LatencyMs.toFixed(0)}ms
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Peak CPU / DB</div>
              <div className="mt-1 text-lg font-semibold font-mono text-slate-900">
                {result.summary.peakCpuUtilization.toFixed(0)}% / {result.summary.peakDbUtilization.toFixed(0)}%
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Repl. Lag: {result.summary.peakReplicationLagMs.toFixed(0)}ms · Stale: {result.summary.avgStaleReadPercent.toFixed(1)}%
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Primary Bottleneck</div>
              <div className="mt-1 truncate text-sm font-semibold text-slate-900">
                {result.summary.bottleneckNodeName ?? 'None'}
              </div>
              <div className="text-[11px] text-slate-400">
                {result.summary.singlePointsOfFailure.length} SPOF(s) detected
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Resilience</div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                {result.summary.survived ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-700">Survived</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    <span className="text-red-700">Degraded / Failed</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-slate-400">Threshold &lt; 5% errors</div>
            </div>
          </div>

          {/* SPOFs Alert */}
          {result.summary.singlePointsOfFailure.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-4 w-4 text-amber-700" />
                Single Points of Failure Detected
              </div>
              <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                {result.summary.singlePointsOfFailure.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Charts */}
          <SimulationCharts ticks={result.ticks} />

          {/* Auto-Scaling Events */}
          {result.scalingEvents.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Horizontal Auto-Scaling Events ({result.scalingEvents.length})
                </h3>
              </div>
              <div className="space-y-1.5 text-xs">
                {result.scalingEvents.map((ev, idx) => (
                  <div
                    key={`${ev.nodeId}-${ev.tick}-${idx}`}
                    className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-3 py-1.5 font-mono"
                  >
                    <span>
                      <strong>t={ev.tick}s</strong> · {ev.nodeName}: {ev.fromReplicas} → {ev.toReplicas} replicas
                    </span>
                    <span className="font-sans text-slate-500">{ev.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Node Breakdown Table */}
          {activeTick && (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Node Metrics Snapshot (t = {activeTick.tick}s)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Component</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Incoming</th>
                      <th className="py-2 pr-4 font-medium">Processed</th>
                      <th className="py-2 pr-4 font-medium">Failed</th>
                      <th className="py-2 pr-4 font-medium">CPU</th>
                      <th className="py-2 pr-4 font-medium">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {Object.values(activeTick.nodeMetrics).map((nm) => (
                      <tr key={nm.nodeId}>
                        <td className="py-2 pr-4 font-sans font-medium text-slate-900">
                          {nm.nodeName}
                        </td>
                        <td className="py-2 pr-4 font-sans">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                              nm.healthStatus === 'healthy'
                                ? 'bg-emerald-50 text-emerald-700'
                                : nm.healthStatus === 'degraded'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {nm.healthStatus}
                          </span>
                        </td>
                        <td className="py-2 pr-4">{nm.incomingRps.toFixed(0)} rps</td>
                        <td className="py-2 pr-4 text-emerald-700">{nm.processedRps.toFixed(0)} rps</td>
                        <td className="py-2 pr-4 text-red-600">{nm.failedRps.toFixed(0)} rps</td>
                        <td className="py-2 pr-4">{nm.cpuUtilization.toFixed(1)}%</td>
                        <td className="py-2 pr-4">{nm.avgLatencyMs.toFixed(1)} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* AI Architecture Reviewer Output */}
      {aiReview && (
        <div className="rounded-lg border border-indigo-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Architecture Review — Score: {aiReview.overallScore}/100
              </h3>
            </div>
            <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
              {aiReview.source === 'ai' ? 'LLM Reviewer' : 'Deterministic Analyzer'}
            </span>
          </div>
          <p className="text-xs text-slate-600">{aiReview.summary}</p>
          <div className="space-y-2.5">
            {aiReview.recommendations.map((rec, i) => (
              <div key={i} className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{rec.problem}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      rec.severity === 'critical' || rec.severity === 'high'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rec.severity}
                  </span>
                </div>
                <div className="text-slate-600">
                  <strong>Why it matters:</strong> {rec.whyItMatters}
                </div>
                <div className="text-slate-700">
                  <strong>Solution:</strong> {rec.suggestedSolution}
                </div>
                <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-500">
                  <span>
                    <strong>Impact:</strong> {rec.expectedImpact}
                  </span>
                  <span>
                    <strong>Cost Impact:</strong> {rec.estimatedCostImpact}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* A/B Architecture Comparison */}
      <ArchitectureComparisonPanel />
    </div>
  );
}
