import { useState } from 'react';
import {
  ArrowLeftRight,
  CopyPlus,
  FileText,
  FlaskConical,
  Play,
  Sparkles,
  Trash2,
  Workflow,
} from 'lucide-react';
import { previewTechnologySwitch, SWITCH_TARGETS } from '@/features/decision-lab/techSwitcher';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';
import { useDecisionLabStore } from '@/stores/decisionLabStore';
import { requestDecisionAdvisor } from '@/services/decisionAdvisorClient';

const SAMPLE_QUESTIONS = [
  'Should I use Kafka or BullMQ for this architecture?',
  'Would gRPC make sense instead of REST for internal communication?',
  'Should I introduce Redis caching or database sharding?',
  'Should I convert synchronous calls to asynchronous messaging?',
];

export function DecisionLabView() {
  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);

  const trafficProfile = useSimulationStore((s) => s.trafficProfile);
  const result = useSimulationStore((s) => s.result);

  const variants = useDecisionLabStore((s) => s.variants);
  const advisorResponse = useDecisionLabStore((s) => s.advisorResponse);
  const cloneCurrentAsVariant = useDecisionLabStore((s) => s.cloneCurrentAsVariant);
  const removeVariant = useDecisionLabStore((s) => s.removeVariant);
  const switchTechnologyInVariant = useDecisionLabStore((s) => s.switchTechnologyInVariant);
  const convertVariantSyncToAsync = useDecisionLabStore((s) => s.convertVariantSyncToAsync);
  const runAllVariants = useDecisionLabStore((s) => s.runAllVariants);
  const generateReport = useDecisionLabStore((s) => s.generateReport);
  const setAdvisorResponse = useDecisionLabStore((s) => s.setAdvisorResponse);

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('grpc');
  const [question, setQuestion] = useState<string>(SAMPLE_QUESTIONS[0]);
  const [advisorLoading, setAdvisorLoading] = useState(false);

  const activeVariant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const targetObj = SWITCH_TARGETS.find((t) => t.id === selectedTargetId) ?? SWITCH_TARGETS[0];
  const preview =
    activeVariant && selectedNodeId
      ? previewTechnologySwitch(
          activeVariant.graph.nodes,
          activeVariant.graph.edges,
          selectedNodeId,
          targetObj
        )
      : null;

  const handleAskAdvisor = async () => {
    setAdvisorLoading(true);
    try {
      const res = await requestDecisionAdvisor({
        question,
        architectureName,
        nodes,
        edges,
        trafficProfile,
        simulationResult: result,
      });
      setAdvisorResponse(res);
    } finally {
      setAdvisorLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Architecture Decision Lab & What-If Simulator
          </h1>
          <p className="text-xs text-slate-500">
            Clone your architecture into variants, switch protocols or messaging engines, and compare under identical workload ({trafficProfile.requestsPerSecond} base RPS, {trafficProfile.pattern}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => cloneCurrentAsVariant()}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <CopyPlus className="h-3.5 w-3.5" />
            Clone Active Architecture
          </button>
          <button
            type="button"
            onClick={runAllVariants}
            disabled={variants.length === 0}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Simulate All Variants
          </button>
        </div>
      </div>

      {/* Variants Grid */}
      {variants.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-2 text-sm font-semibold text-slate-800">
            Start a What-If Experiment
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Click <strong>Clone Active Architecture</strong> twice to create Variant A (baseline) and Variant B (modified), then switch technologies and simulate both.
          </p>
          <button
            type="button"
            onClick={() => {
              cloneCurrentAsVariant(`${architectureName} (Baseline A)`);
              cloneCurrentAsVariant(`${architectureName} (Experiment B)`);
            }}
            className="mt-4 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Create Baseline A & Experiment B
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {variants.map((v) => (
              <div
                key={v.id}
                className={`rounded-lg border bg-white p-4 space-y-3 ${
                  activeVariant?.id === v.id ? 'border-blue-500 ring-1 ring-blue-100' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setSelectedNodeId(v.graph.nodes[0]?.id ?? '');
                    }}
                    className="text-left"
                  >
                    <div className="text-sm font-semibold text-slate-900">{v.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {v.graph.nodes.length} nodes · {v.graph.edges.length} edges
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeVariant(v.id)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Remove variant"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <ul className="space-y-1 text-[11px] text-slate-600">
                  {v.changesSummary.slice(-3).map((ch, idx) => (
                    <li key={idx} className="truncate">
                      • {ch}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => convertVariantSyncToAsync(v.id)}
                    className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Workflow className="h-3 w-3" />
                    Convert Sync → Async
                  </button>
                </div>

                {v.result && v.cost && (
                  <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 font-mono text-[11px]">
                    <div>
                      <div className="text-slate-400 font-sans">P95</div>
                      <div className="font-semibold">{v.result.summary.p95LatencyMs.toFixed(1)}ms</div>
                    </div>
                    <div>
                      <div className="text-slate-400 font-sans">Errors</div>
                      <div
                        className={`font-semibold ${
                          v.result.summary.overallErrorRatePercent > 1 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {v.result.summary.overallErrorRatePercent.toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 font-sans">Cost</div>
                      <div className="font-semibold">${v.cost.totalMonthlyUsd.toFixed(0)}/mo</div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Interactive Technology Switcher */}
          {activeVariant && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-blue-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Interactive Technology Switcher — {activeVariant.name}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedNodeId || activeVariant.graph.nodes[0]?.id || ''}
                  onChange={(e) => setSelectedNodeId(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {activeVariant.graph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.data.name} ({n.data.type})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">→</span>
                <select
                  value={selectedTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {SWITCH_TARGETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const nodeId = selectedNodeId || activeVariant.graph.nodes[0]?.id;
                    if (nodeId) switchTechnologyInVariant(activeVariant.id, nodeId, targetObj);
                  }}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Apply Switch
                </button>
              </div>

              {preview && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                  <div className="font-medium text-slate-800">
                    Migration Preview: {preview.fromType} → {preview.toType} ({preview.preservedEdges} edge(s) preserved, {preview.incompatibleEdges.length} incompatible)
                  </div>
                  {preview.migrationWarnings.map((w, idx) => (
                    <div key={idx} className="text-amber-700">
                      ⚠ {w}
                    </div>
                  ))}
                  {preview.configAdjustments.map((c, idx) => (
                    <div key={idx} className="text-slate-600">
                      • {c}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Side-by-Side Comparison Matrix */}
          {variants.some((v) => v.result) && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Side-by-Side Variant Comparison (Identical Workload)
                </h3>
                {variants.length >= 2 && variants[0].result && variants[1].result && (
                  <button
                    type="button"
                    onClick={() => {
                      generateReport(variants[0].id, variants[1].id);
                      setActiveSection('reports');
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-blue-600" />
                    Generate Decision Report
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Variant</th>
                      <th className="py-2 pr-4 font-medium">Avg Lat</th>
                      <th className="py-2 pr-4 font-medium">P95 / P99</th>
                      <th className="py-2 pr-4 font-medium">Throughput</th>
                      <th className="py-2 pr-4 font-medium">Error Rate</th>
                      <th className="py-2 pr-4 font-medium">Peak Queue</th>
                      <th className="py-2 pr-4 font-medium">Cost/Mo</th>
                      <th className="py-2 font-medium">Cost/1M Req</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {variants.map((v) =>
                      v.result && v.cost ? (
                        <tr key={v.id}>
                          <td className="py-2 pr-4 font-sans font-semibold text-slate-900">{v.name}</td>
                          <td className="py-2 pr-4">{v.result.summary.avgLatencyMs.toFixed(1)} ms</td>
                          <td className="py-2 pr-4">
                            {v.result.summary.p95LatencyMs.toFixed(1)} / {v.result.summary.p99LatencyMs.toFixed(1)} ms
                          </td>
                          <td className="py-2 pr-4">{v.result.summary.avgThroughputRps.toFixed(0)} rps</td>
                          <td className="py-2 pr-4">{v.result.summary.overallErrorRatePercent.toFixed(2)}%</td>
                          <td className="py-2 pr-4">{v.result.summary.peakQueueDepth.toFixed(0)}</td>
                          <td className="py-2 pr-4">${v.cost.totalMonthlyUsd.toFixed(2)}</td>
                          <td className="py-2">
                            {v.cost.costPerMillionRequestsUsd !== null
                              ? `$${v.cost.costPerMillionRequestsUsd.toFixed(4)}`
                              : '—'}
                          </td>
                        </tr>
                      ) : null
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* AI Architecture Decision Advisor */}
      <div className="rounded-lg border border-indigo-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            AI Architecture Decision Advisor
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuestion(q)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a technology trade-off question..."
            className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
          />
          <button
            type="button"
            onClick={handleAskAdvisor}
            disabled={advisorLoading}
            className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {advisorLoading ? 'Analyzing...' : 'Evaluate Trade-offs'}
          </button>
        </div>

        {advisorResponse && (
          <div className="space-y-3 pt-2">
            {advisorResponse.recommendations.map((rec, idx) => (
              <div key={idx} className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                <div className="font-semibold text-slate-900">Problem: {rec.currentProblem}</div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {rec.alternatives.map((alt) => (
                    <div key={alt.name} className="rounded border border-slate-200 bg-white p-2.5">
                      <div className="font-semibold text-slate-800">{alt.name}</div>
                      <div className="mt-1 text-emerald-700">+ {alt.advantages.join('; ')}</div>
                      <div className="mt-0.5 text-rose-700">- {alt.disadvantages.join('; ')}</div>
                    </div>
                  ))}
                </div>
                <div className="text-slate-700">
                  <strong>Recommended:</strong> {rec.recommendedApproach}
                </div>
                <div className="text-slate-600">
                  <strong>Performance Impact:</strong> {rec.expectedPerformanceImpact} ·{' '}
                  <strong>Complexity:</strong> {rec.operationalComplexity} ·{' '}
                  <strong>Cost:</strong> {rec.costImplications}
                </div>
                <div className="text-slate-500">
                  <strong>When recommendation changes:</strong> {rec.changeConditions}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
