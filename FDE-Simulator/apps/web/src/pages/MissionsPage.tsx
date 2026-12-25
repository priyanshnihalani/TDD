import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Search, ArrowRight, Layers, Lock } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { MissionIllustration } from '../components/illustrations/PapercraftArt';

export const MissionsPage: React.FC = () => {
  const { missions, personas, progression, fetchInitialData } = useAppStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');

  useEffect(() => {
    if (missions.length === 0) fetchInitialData();
  }, [fetchInitialData, missions.length]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(missions.map((m) => m.category)))],
    [missions]
  );

  const filtered = useMemo(() => {
    return missions.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (difficulty !== 'All' && m.difficulty !== difficulty) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.businessScenario.toLowerCase().includes(q) ||
          m.architectureType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [missions, category, difficulty, search]);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b-2 border-[#23211E]">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2E5E4E]">
            MISSIONS CATALOG · ARCHITECTURE DRIVEN
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#23211E] mt-1">
            Engineering Missions
          </h1>
          <p className="text-sm text-[#4A463F] mt-1">
            Realistic business and AI engineering engagements. The problem determines the architecture—not every mission requires an autonomous agent.
          </p>
        </div>
        <Link
          to="/missions/generate"
          className="btn-tactile-dark shrink-0 self-start"
        >
          + Generate Mission
        </Link>
      </div>

      {/* Interactive Category Tabs + Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`cursor-pointer px-3 py-1.5 rounded-xs font-mono text-xs font-bold border-2 transition-all ${
                category === c
                  ? 'bg-[#23211E] text-[#FAF8F2] border-[#23211E] shadow-[2px_2px_0_0_#9C5B2E]'
                  : 'bg-[#FAF6EC] text-[#23211E] border-[#23211E]/35 hover:border-[#23211E]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5C5346] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search missions, architectures, or business scenarios..."
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#FAF6EC] border-2 border-[#23211E] rounded-xs focus:outline-none focus:bg-white"
            />
          </div>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="px-3 py-2.5 text-sm font-mono font-bold bg-[#FAF6EC] border-2 border-[#23211E] rounded-xs focus:outline-none"
          >
            <option value="All">All Levels</option>
            <option value="Foundation">Foundation</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      </div>

      {/* Layered Dossier Mission Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((mission, idx) => {
          const persona = personas.find((p) => p.id === mission.defaultPersonaId);
          const isFeatured = idx === 0 && filtered.length > 2;
          const isUnlocked =
            !progression ||
            progression.unlockAllMode ||
            progression.unlockedMissionIds.includes(mission.id) ||
            mission.id.startsWith('mission-gen-');
          const requiredLevel =
            mission.difficulty === 'Foundation'
              ? 'Level 1'
              : mission.difficulty === 'Intermediate'
              ? 'Level 2'
              : 'Level 3';
          const outerFrames = [
            'bg-[#D8C7A8]',
            'bg-[#C87D44]',
            'bg-[#3D69A8]',
            'bg-[#4C6B53]',
          ];
          return (
            <div
              key={mission.id}
              className={`rounded-xs border-2 border-[#23211E] p-2 shadow-[4px_5px_0_0_rgba(35,33,30,0.2)] transition-all ${
                outerFrames[idx % outerFrames.length]
              } ${isFeatured ? 'md:col-span-2' : ''}`}
            >
              <div className="rounded-xs border border-dashed border-[#23211E]/60 bg-[#FAF6EC] p-5 h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F7F5EF] border border-[#DCD7CC] text-[#34495E]">
                    {mission.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full ${
                        mission.status === 'in_progress'
                          ? 'bg-[#C5D96A]/45 text-[#22252A]'
                          : mission.status === 'completed'
                          ? 'bg-[#A8B6A0]/40 text-[#22252A]'
                          : 'bg-[#F7F5EF] text-[#6E6A61]'
                      }`}
                    >
                      {mission.status === 'in_progress'
                        ? 'In Progress'
                        : mission.status === 'completed'
                        ? 'Completed'
                        : 'Not Started'}
                    </span>
                    <span className="font-mono text-[11px] text-[#6E6A61]">
                      {mission.difficulty}
                    </span>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">{mission.title}</h2>
                    <p className="text-sm text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                      {mission.businessScenario}
                    </p>
                  </div>
                  <MissionIllustration category={mission.category} />
                </div>

                <div className="mt-4 pt-4 border-t border-[#F4F4F5] space-y-2 text-xs text-[#52525B]">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                    <span className="truncate">{mission.architectureType}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#71717A]" />
                      {mission.suggestedHours}
                    </span>
                    {persona && (
                      <span className="text-[#71717A]">
                        Stakeholder: <strong className="text-[#111827]">{persona.name}</strong> ({persona.designation})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2.5">
                {isUnlocked ? (
                  <>
                    <Link
                      to={`/missions/${mission.id}`}
                      className="btn-tactile-secondary flex-1"
                    >
                      Inspect Mission Brief
                    </Link>
                    <Link
                      to={`/missions/${mission.id}/meeting`}
                      className="btn-tactile-primary flex-1"
                    >
                      Start Client Meeting
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </>
                ) : (
                  <div className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white border-2 border-slate-200 text-xs font-semibold text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    Locked · Unlocks at {requiredLevel}
                  </div>
                )}
              </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
