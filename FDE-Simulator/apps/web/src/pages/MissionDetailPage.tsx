import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Database,
  FolderGit2,
  ShieldAlert,
  CheckSquare,
  Target,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export const MissionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { missions, personas, fetchInitialData } = useAppStore();

  useEffect(() => {
    if (missions.length === 0) fetchInitialData();
  }, [fetchInitialData, missions.length]);

  const mission = missions.find((m) => m.id === id || m.slug === id);
  const persona = personas.find((p) => p.id === mission?.defaultPersonaId);

  if (!mission) {
    return (
      <div className="max-w-4xl mx-auto px-8 py-12">
        <p className="text-sm text-[#71717A]">Loading mission details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link
        to="/missions"
        className="btn-tactile-secondary inline-flex"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Missions
      </Link>

      {/* Hero Header */}
      <div className="card-tactile p-6 bg-[#DFD4C1]">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-sm bg-[#FAF6EC] border border-[#23211E] text-[#23211E]">
                {mission.category}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-sm bg-[#215294] border border-[#23211E] text-[#FAF8F2]">
                {mission.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#3E3A34]">
                <Clock className="w-3.5 h-3.5" />
                {mission.suggestedHours}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#23211E]">
              {mission.title}
            </h1>
            <p className="text-sm text-[#3E3A34] max-w-2xl leading-relaxed font-medium">
              {mission.problemStatement}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link to={`/missions/${mission.id}/build`} className="btn-tactile-secondary">
              Build Workspace
            </Link>
            <Link to={`/missions/${mission.id}/present`} className="btn-tactile-secondary">
              Present Solution
            </Link>
            <Link to={`/missions/${mission.id}/meeting`} className="btn-tactile-primary">
              Enter Client Meeting
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t-2 border-[#23211E]/20 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-sm bg-[#FAF6EC] border border-[#23211E]/40">
            <span className="font-mono font-bold text-[#9C5B2E] uppercase block mb-1">Recommended Architecture</span>
            <span className="text-[#23211E] font-medium">{mission.architectureType}</span>
          </div>
          {persona && (
            <div className="p-3 rounded-sm bg-[#FAF6EC] border border-[#23211E]/40">
              <span className="font-mono font-bold text-[#2E5E4E] uppercase block mb-1">Primary Stakeholder</span>
              <span className="text-[#23211E] font-medium">
                {persona.name} — {persona.designation}, {persona.company} ({persona.technicalLevel} Tech Literacy)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Scenario & Background */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card-tactile p-5 space-y-2">
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#9C5B2E]">Business Scenario</h2>
          <p className="text-sm text-[#3E3A34] leading-relaxed">{mission.businessScenario}</p>
        </div>
        <div className="card-tactile p-5 space-y-2">
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#215294]">Client Background</h2>
          <p className="text-sm text-[#3E3A34] leading-relaxed">{mission.clientBackground}</p>
        </div>
      </div>

      {/* Requirements & Constraints */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="card-tactile p-5">
          <h3 className="text-sm font-extrabold text-[#23211E] mb-3 flex items-center gap-2">
            <Target className="w-4 h-4 text-[#215294]" />
            Business Requirements
          </h3>
          <ul className="space-y-2 text-xs text-[#3E3A34] list-disc pl-4">
            {mission.businessRequirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>

        <div className="card-tactile p-5">
          <h3 className="text-sm font-extrabold text-[#23211E] mb-3 flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#2E5E4E]" />
            Technical Requirements
          </h3>
          <ul className="space-y-2 text-xs text-[#3E3A34] list-disc pl-4">
            {mission.technicalRequirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>

        <div className="card-tactile p-5 bg-[#F7E8D8]">
          <h3 className="text-sm font-extrabold text-[#23211E] mb-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#9C5B2E]" />
            Constraints
          </h3>
          <ul className="space-y-2 text-xs text-[#4A2F1D] list-disc pl-4">
            {mission.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Datasets & Starter Project */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card-tactile p-5">
          <h3 className="text-sm font-extrabold text-[#23211E] mb-3 flex items-center gap-2">
            <Database className="w-4 h-4 text-[#2E5E4E]" />
            Available Datasets
          </h3>
          <div className="space-y-2.5">
            {mission.availableDatasets.map((ds) => (
              <div key={ds.name} className="p-3 rounded-sm bg-[#EDE7DA] border border-[#23211E]/35">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-[#23211E]">
                  <span>{ds.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[#71717A]">
                      {ds.format} · {ds.size}
                    </span>
                    <a
                      href={`/api/missions/${mission.id}/datasets/${encodeURIComponent(ds.name)}`}
                      download={ds.name}
                      className="font-sans text-[11px] px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-indigo-600 hover:bg-indigo-50"
                    >
                      Download
                    </a>
                  </div>
                </div>
                <p className="text-xs text-[#52525B] mt-1">{ds.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E4E4E7] p-5">
          <h3 className="text-sm font-semibold text-[#111827] mb-3 flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[#71717A]" />
            Starter Project
          </h3>
          <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-2">
            <div className="text-xs font-mono font-medium text-[#111827]">
              {mission.starterProject.repoName}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {mission.starterProject.stack.map((s) => (
                <span
                  key={s}
                  className="text-[11px] px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-[#3F3F46]"
                >
                  {s}
                </span>
              ))}
            </div>
            <div className="pt-2 border-t border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] mb-1">Key files:</div>
              <div className="flex flex-wrap gap-1.5">
                {mission.starterProject.files.map((f) => (
                  <code key={f} className="text-[11px] font-mono text-[#52525B] bg-white px-1.5 py-0.5 rounded border border-[#E4E4E7]">
                    {f}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Deliverables, Acceptance & Evaluation */}
      <div className="bg-white rounded-xl border border-[#E4E4E7] p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <h3 className="text-sm font-semibold text-[#111827] mb-2">Expected Deliverables</h3>
          <ul className="space-y-1.5 text-xs text-[#52525B] list-disc pl-4">
            {mission.expectedDeliverables.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[#111827] mb-2">Acceptance Criteria</h3>
          <ul className="space-y-1.5 text-xs text-[#52525B] list-disc pl-4">
            {mission.acceptanceCriteria.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-[#111827] mb-2">Evaluation Rubric</h3>
          <div className="space-y-2">
            {mission.evaluationCriteria.map((e) => (
              <div key={e.dimension} className="text-xs">
                <div className="flex justify-between font-medium text-[#111827]">
                  <span>{e.dimension}</span>
                  <span>{e.weight}%</span>
                </div>
                <p className="text-[#71717A]">{e.criteria}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
