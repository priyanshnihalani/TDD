import { ArrowRight, Award, CheckCircle2, Compass, Play } from 'lucide-react';
import type { ScenarioDefinition } from '@shared/types';
import { PREBUILT_SCENARIOS } from '@/features/scenarios/prebuiltScenarios';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';
import { useChallengeStore } from '@/stores/challengeStore';

export function ScenariosView() {
  const loadArchitecture = useArchitectureStore((s) => s.loadArchitecture);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);
  const updateTrafficProfile = useSimulationStore((s) => s.updateTrafficProfile);
  const clearFailures = useSimulationStore((s) => s.clearFailures);
  const executeSimulation = useSimulationStore((s) => s.executeSimulation);
  const setActiveScenarioId = useChallengeStore((s) => s.setActiveScenarioId);
  const evaluations = useChallengeStore((s) => s.evaluations);

  const masteredCount = PREBUILT_SCENARIOS.filter((s) => evaluations[s.id]?.passed).length;

  const handleLoad = (scenario: ScenarioDefinition, autoSimulate: boolean) => {
    setActiveScenarioId(scenario.id);
    loadArchitecture({
      id: `scenario-${scenario.id}`,
      name: scenario.title,
      description: scenario.summary,
      nodes: scenario.nodes,
      edges: scenario.edges,
      updatedAt: new Date().toISOString(),
    });
    updateTrafficProfile(scenario.defaultTraffic);
    clearFailures();
    if (autoSimulate) {
      executeSimulation();
    }
    setActiveSection('builder');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Prebuilt System Design Scenarios & Challenges
          </h1>
          <p className="text-xs text-slate-500">
            Load production-inspired architectures, tune configurations, and pass SLA + budget challenges.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2">
          <Award className="h-4 w-4 text-amber-500" />
          <div className="text-xs">
            <span className="font-semibold text-slate-900">
              {masteredCount} / {PREBUILT_SCENARIOS.length}
            </span>{' '}
            <span className="text-slate-500">Challenges Mastered</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PREBUILT_SCENARIOS.map((sc) => (
          <div
            key={sc.id}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  <Compass className="h-3 w-3" />
                  {sc.category}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    sc.difficulty === 'Beginner'
                      ? 'bg-emerald-50 text-emerald-700'
                      : sc.difficulty === 'Intermediate'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-purple-50 text-purple-700'
                  }`}
                >
                  {sc.difficulty}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">{sc.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{sc.summary}</p>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500">{sc.explanation}</p>

              {sc.challenge && (
                <div className="rounded border border-blue-100 bg-blue-50/50 p-2 text-[11px] text-slate-700">
                  <div className="flex items-center justify-between font-semibold text-blue-900">
                    <span>Challenge SLA Target</span>
                    {evaluations[sc.id]?.passed && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-600">
                    P95 ≤ {sc.challenge.maxP95LatencyMs}ms · Err ≤ {sc.challenge.maxErrorRatePercent}% · Budget ≤ ${sc.challenge.maxMonthlyCostUsd}/mo
                  </div>
                </div>
              )}

              <div className="rounded border border-slate-100 bg-slate-50 p-2 text-[11px] text-slate-600">
                <div className="font-semibold text-slate-700">Suggested Experiments:</div>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {sc.suggestedExperiments.map((exp, idx) => (
                    <li key={idx}>{exp}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="font-mono text-[11px] text-slate-500">
                {sc.nodes.length} nodes · {sc.defaultTraffic.requestsPerSecond} rps
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLoad(sc, false)}
                  className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Load
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleLoad(sc, true)}
                  className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Load & Run
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
