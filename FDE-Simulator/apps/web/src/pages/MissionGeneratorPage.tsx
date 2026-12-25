import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { Mission } from '../types';

const CATEGORIES = [
  'AI Agent Engineering',
  'RAG Applications',
  'AI Workflow Automation',
  'AI-Powered Backend Applications',
  'Data Intelligence',
  'Document Processing',
  'Customer Support Automation',
  'Production Debugging',
  'API Integrations',
  'AI Application Security',
];

export const MissionGeneratorPage: React.FC = () => {
  const navigate = useNavigate();
  const { personas, fetchInitialData } = useAppStore();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[2]);
  const [difficulty, setDifficulty] = useState<Mission['difficulty']>('Intermediate');
  const [businessProblem, setBusinessProblem] = useState('');
  const [personaId, setPersonaId] = useState('persona-ops-manager');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (personas.length === 0) fetchInitialData();
  }, [fetchInitialData, personas.length]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateMission({
        title,
        category,
        difficulty,
        businessProblem,
        personaId,
      });
      await fetchInitialData();
      navigate(`/missions/${res.mission.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-8 py-8 space-y-6">
      <Link
        to="/missions"
        className="btn-tactile-secondary inline-flex"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Missions
      </Link>

      <div className="card-tactile bg-[#DFD4C1] p-6 space-y-2">
        <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#2E5E4E]">
          <Sparkles className="w-4 h-4" />
          VALIDATED MISSION GENERATOR
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#23211E]">
          Generate Custom Engineering Mission
        </h1>
        <p className="text-sm text-[#3E3A34]">
          Generates a full business scenario, dataset, starter repo, and hidden reference test suite. The reference solution is executed against hidden tests before publication.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="card-tactile p-6 space-y-4 text-sm"
      >
        {error && (
          <div className="p-3 rounded-sm bg-rose-50 border-2 border-rose-700 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label className="block font-mono text-xs font-bold text-[#23211E] mb-1">
            Mission Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. AI Insurance Claims Triage Assistant"
            className="w-full px-3 py-2 text-sm bg-white border-2 border-[#23211E] rounded-sm focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-mono text-xs font-bold text-[#23211E] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold bg-white border-2 border-[#23211E] rounded-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-xs font-bold text-[#23211E] mb-1">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Mission['difficulty'])}
              className="w-full px-3 py-2 text-xs font-bold bg-white border-2 border-[#23211E] rounded-sm"
            >
              <option value="Foundation">Foundation</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Stakeholder Persona
            </label>
            <select
              value={personaId}
              onChange={(e) => setPersonaId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg"
            >
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.designation})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111827] mb-1">
            Business Problem Description
          </label>
          <textarea
            rows={4}
            required
            value={businessProblem}
            onChange={(e) => setBusinessProblem(e.target.value)}
            placeholder="Describe the client's operational bottleneck, volume, and constraints..."
            className="w-full p-3 text-sm bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] flex items-center gap-2 text-xs text-[#52525B]">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          Hidden reference solution & tests are validated server-side and kept inaccessible to learners.
        </div>

        <button
          type="submit"
          disabled={generating || !title.trim() || businessProblem.trim().length < 10}
          className="w-full py-2.5 rounded-lg bg-[#111827] text-white text-sm font-medium hover:bg-[#27272A] disabled:opacity-40 transition-colors"
        >
          {generating ? 'Generating & Validating Mission...' : 'Generate & Validate Mission'}
        </button>
      </form>
    </div>
  );
};
