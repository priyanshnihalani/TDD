import { useState } from 'react';
import { ArrowRight, Calculator, CheckCircle2, Circle, GraduationCap } from 'lucide-react';
import { CURRICULUM_MODULES } from '@/features/learning/curriculumData';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';
import { PREBUILT_SCENARIOS } from '@/features/scenarios/prebuiltScenarios';
import { useChallengeStore } from '@/stores/challengeStore';

const COMPLETED_KEY = 'infrasim_completed_modules_v1';

function loadCompleted(): number[] {
  try {
    return JSON.parse(localStorage.getItem(COMPLETED_KEY) || '[]') as number[];
  } catch {
    return [];
  }
}

export function LearningPathView() {
  const [completedIds, setCompletedIds] = useState<number[]>(loadCompleted);
  const [partFilter, setPartFilter] = useState<string>('All');

  // Capacity Estimation Calculator State (Module 1.5 & 1.6)
  const [dau, setDau] = useState(1_000_000);
  const [reqPerUserDay, setReqPerUserDay] = useState(20);
  const [peakMultiplier, setPeakMultiplier] = useState(3);
  const [avgPayloadKb, setAvgPayloadKb] = useState(12);
  const [writeFraction, setWriteFraction] = useState(0.2);

  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);
  const loadArchitecture = useArchitectureStore((s) => s.loadArchitecture);
  const updateTrafficProfile = useSimulationStore((s) => s.updateTrafficProfile);
  const setActiveScenarioId = useChallengeStore((s) => s.setActiveScenarioId);

  const toggleModule = (id: number) => {
    const next = completedIds.includes(id)
      ? completedIds.filter((x) => x !== id)
      : [...completedIds, id];
    setCompletedIds(next);
    try {
      localStorage.setItem(COMPLETED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Back-of-the-envelope calculations
  const totalReqPerDay = dau * reqPerUserDay;
  const avgQps = totalReqPerDay / 86400;
  const peakQps = avgQps * peakMultiplier;
  const writeQps = avgQps * writeFraction;
  const dailyStorageGb = (totalReqPerDay * writeFraction * avgPayloadKb) / (1024 * 1024);
  const fiveYearStorageTb = (dailyStorageGb * 365 * 5) / 1024;
  const peakBandwidthMbps = (peakQps * avgPayloadKb * 8) / 1024;
  const cache20PercentGb = Math.max(0.5, dailyStorageGb * 0.2 * 7); // 7-day hot working set

  const parts = ['All', 'Part 1 · Foundations', 'Part 2 · Distributed systems', 'Part 3 · Under the hood'];
  const visibleModules = CURRICULUM_MODULES.filter(
    (m) => partFilter === 'All' || m.part === partFilter
  );

  const handleOpenModuleAction = (mod: (typeof CURRICULUM_MODULES)[number]) => {
    if (mod.scenarioId) {
      const sc = PREBUILT_SCENARIOS.find((s) => s.id === mod.scenarioId);
      if (sc) {
        setActiveScenarioId(sc.id);
        loadArchitecture({
          id: `scenario-${sc.id}`,
          name: sc.title,
          description: sc.summary,
          nodes: sc.nodes,
          edges: sc.edges,
          updatedAt: new Date().toISOString(),
        });
        updateTrafficProfile(sc.defaultTraffic);
        setActiveSection('builder');
        return;
      }
    }
    setActiveSection(mod.targetSection);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            System Design Learning Path (19 Modules)
          </h1>
          <p className="text-xs text-slate-500">
            Structured progression from Foundations to Distributed Systems and Classic Algorithms, linked directly to live labs.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs">
          <GraduationCap className="h-4 w-4 text-blue-600" />
          <span className="font-semibold text-slate-900">
            {completedIds.length} / {CURRICULUM_MODULES.length}
          </span>
          <span className="text-slate-500">Modules Completed</span>
        </div>
      </div>

      {/* Interactive Capacity Estimation Lab (Module 1.5 & 1.6) */}
      <div className="rounded-lg border border-blue-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Module 1 Lab: Back-of-the-Envelope Capacity Estimator
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              updateTrafficProfile({
                requestsPerSecond: Math.max(10, Math.round(avgQps)),
                spikeMultiplier: peakMultiplier,
                avgPayloadKb,
                readWriteRatio: Math.round((1 - writeFraction) * 100) / 100,
              });
              setActiveSection('simulations');
            }}
            className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Apply {Math.round(avgQps)} RPS to Simulator
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">DAU</label>
            <input
              type="number"
              min={100}
              step={100000}
              value={dau}
              onChange={(e) => setDau(Math.max(100, Number(e.target.value)))}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Req / User / Day</label>
            <input
              type="number"
              min={1}
              value={reqPerUserDay}
              onChange={(e) => setReqPerUserDay(Math.max(1, Number(e.target.value)))}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Peak Multiplier</label>
            <input
              type="number"
              min={1}
              max={20}
              value={peakMultiplier}
              onChange={(e) => setPeakMultiplier(Math.max(1, Number(e.target.value)))}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Payload (KB)</label>
            <input
              type="number"
              min={1}
              value={avgPayloadKb}
              onChange={(e) => setAvgPayloadKb(Math.max(1, Number(e.target.value)))}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Write Fraction</label>
            <input
              type="number"
              min={0.01}
              max={1}
              step={0.05}
              value={writeFraction}
              onChange={(e) => setWriteFraction(Math.min(1, Math.max(0.01, Number(e.target.value))))}
              className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">Avg QPS</div>
            <div className="font-mono text-sm font-semibold text-slate-900">{avgQps.toFixed(1)}</div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">Peak QPS</div>
            <div className="font-mono text-sm font-semibold text-blue-700">{peakQps.toFixed(1)}</div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">Write QPS</div>
            <div className="font-mono text-sm font-semibold text-slate-900">{writeQps.toFixed(1)}</div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">Daily Storage</div>
            <div className="font-mono text-sm font-semibold text-slate-900">{dailyStorageGb.toFixed(2)} GB</div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">5-Year Storage</div>
            <div className="font-mono text-sm font-semibold text-slate-900">{fiveYearStorageTb.toFixed(2)} TB</div>
          </div>
          <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] text-slate-500">Peak Bandwidth / 80-20 Cache</div>
            <div className="font-mono text-xs font-semibold text-slate-900">
              {peakBandwidthMbps.toFixed(1)} Mbps · {cache20PercentGb.toFixed(1)} GB
            </div>
          </div>
        </div>
      </div>

      {/* Part Filter */}
      <div className="flex flex-wrap gap-2">
        {parts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPartFilter(p)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              partFilter === p
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* 19 Modules Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleModules.map((mod) => {
          const isDone = completedIds.includes(mod.id);
          return (
            <div
              key={mod.id}
              className={`flex flex-col justify-between rounded-lg border bg-white p-4 ${
                isDone ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    Module {mod.id} · {mod.lessonsCount} lessons · {mod.durationMin}m
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    className="text-slate-400 hover:text-emerald-600"
                    title={isDone ? 'Mark incomplete' : 'Mark completed'}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div>
                  <div className="text-[10px] font-medium text-blue-600">{mod.part}</div>
                  <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{mod.summary}</p>
                </div>

                <ul className="space-y-1 rounded bg-slate-50 p-2.5 text-[11px] text-slate-600">
                  {mod.lessons.map((l, idx) => (
                    <li key={idx}>• {l}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleOpenModuleAction(mod)}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>{mod.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
