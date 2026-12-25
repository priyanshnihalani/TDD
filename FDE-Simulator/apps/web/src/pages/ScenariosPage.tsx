import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Lock, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import { ClientScenario } from '../types';
import { useAppStore } from '../store/useAppStore';

export const ScenariosPage: React.FC = () => {
  const { personas, progression, fetchInitialData } = useAppStore();
  const [scenarios, setScenarios] = useState<ClientScenario[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (personas.length === 0) fetchInitialData();
    api
      .getScenarios()
      .then(setScenarios)
      .finally(() => setLoading(false));
  }, [fetchInitialData, personas.length]);

  const categories = ['All', ...Array.from(new Set(scenarios.map((s) => s.trainingCategory)))];
  const visibleScenarios =
    selectedCategory === 'All'
      ? scenarios
      : scenarios.filter((s) => s.trainingCategory === selectedCategory);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-5 border-b-2 border-[#23211E]">
        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#215294]">
          COMMUNICATION DRILLS · 10 SCENARIOS
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#23211E] mt-1">
          Client Engagement Scenarios
        </h1>
        <p className="text-sm text-[#4A463F] mt-1">
          Practice high-stakes stakeholder conversations—from cost escalations and angry production outages to scope creep and executive handovers. Repeat any drill to track score improvement.
        </p>
      </div>

      {/* Interactive Drill Category Filter */}
      {!loading && categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`cursor-pointer px-3 py-1.5 rounded-xs font-mono text-xs font-bold border-2 transition-all ${
                selectedCategory === cat
                  ? 'bg-[#215294] text-[#FAF8F2] border-[#23211E] shadow-[2px_2px_0_0_#23211E]'
                  : 'bg-[#FAF6EC] text-[#23211E] border-[#23211E]/35 hover:border-[#23211E]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="font-mono text-sm text-[#5C5346]">Loading scenarios...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleScenarios.map((scenario) => {
            const persona = personas.find((p) => p.id === scenario.personaId);
            const isUnlocked =
              !progression ||
              progression.unlockAllMode ||
              progression.unlockedScenarioIds.includes(scenario.id);
            const reqLevel =
              scenario.difficulty === 'Foundation'
                ? 'Level 1'
                : scenario.difficulty === 'Intermediate'
                ? 'Level 2'
                : 'Level 3';
            return (
              <div
                key={scenario.id}
                className={`rounded-xs border-2 border-[#23211E] p-5 flex flex-col justify-between transition-all ${
                  isUnlocked
                    ? 'bg-[#FAF6EC] shadow-[4px_4px_0_0_rgba(35,33,30,0.2)] hover:-translate-y-0.5'
                    : 'bg-[#EDE4D3] border-dashed opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-xs bg-[#E3D8C5] border border-[#23211E]/40 text-[#23211E]">
                      Scenario {scenario.number} · {scenario.trainingCategory}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#9C5B2E]">
                      {scenario.difficulty}
                    </span>
                  </div>

                  <h2 className="text-lg font-extrabold text-[#23211E]">
                    {scenario.title}
                  </h2>

                  <blockquote className="mt-3 p-3 rounded-xs bg-[#1F2124] border border-[#23211E] text-xs font-mono text-[#E6E1D6] italic leading-relaxed">
                    “{scenario.openingPrompt}”
                  </blockquote>

                  <p className="text-xs text-[#4A463F] mt-3 leading-relaxed">
                    {scenario.contextSummary}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F4F4F5] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-[#52525B]">
                    {persona && (
                      <span>
                        <strong>{persona.name}</strong> ({persona.designation})
                      </span>
                    )}
                    {scenario.bestScore !== null && scenario.bestScore !== undefined && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono text-[11px]">
                        <Award className="w-3 h-3" />
                        Best: {scenario.bestScore}%
                      </span>
                    )}
                  </div>

                  {isUnlocked ? (
                    <Link
                      to={`/scenarios/${scenario.id}`}
                      className="btn-tactile-primary shrink-0"
                    >
                      {scenario.attemptCount && scenario.attemptCount > 0 ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          Practice Again ({scenario.attemptCount})
                        </>
                      ) : (
                        <>
                          Start Drill
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-[#DCD7CC] text-xs text-[#6E6A61] shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      {reqLevel}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
