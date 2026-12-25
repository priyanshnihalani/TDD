import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  AlertTriangle,
  Terminal,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { FDEEvaluationReport } from '../types';

export const EvaluationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { missions, fetchInitialData } = useAppStore();

  const [reports, setReports] = useState<FDEEvaluationReport[]>([]);
  const [testOutput, setTestOutput] = useState('');
  const [learningReflection, setLearningReflection] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (missions.length === 0) fetchInitialData();
  }, [fetchInitialData, missions.length]);

  useEffect(() => {
    if (!id) return;
    api.getEvaluations(id).then(setReports);
  }, [id]);

  const mission = missions.find((m) => m.id === id || m.slug === id);

  if (!mission) {
    return (
      <div className="max-w-4xl mx-auto px-8 py-12 text-sm text-[#71717A]">
        Loading evaluation workspace...
      </div>
    );
  }

  const latest = reports[0];

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learningReflection.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await api.submitEvaluation(mission.id, {
        testOutput,
        learningReflection,
      });
      setReports((prev) => [created, ...prev]);
      fetchInitialData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={`/missions/${mission.id}`}
          className="btn-tactile-secondary"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Mission Brief
        </Link>
        <Link
          to="/dashboard"
          className="font-mono text-xs font-bold text-[#2E5E4E] hover:underline"
        >
          View Level Map Progress →
        </Link>
      </div>

      <div className="card-tactile bg-[#DFD4C1] p-6">
        <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#2E5E4E] mb-1">
          <Award className="w-4 h-4" />
          FINAL FDE EVALUATION
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#23211E]">
          {mission.title}
        </h1>
        <p className="text-sm text-[#3E3A34] mt-1">
          Technical correctness requires real automated test execution evidence. Communication, business understanding, and architecture defense are aggregated from your Client Meeting and Presentation Lab sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Evidence Submission Form */}
        <form
          onSubmit={handleEvaluate}
          className="lg:col-span-6 card-tactile p-6 space-y-4"
        >
          <div>
            <label className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#23211E] mb-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#9C5B2E]" />
              Automated Test Execution Output
            </label>
            <p className="text-[11px] text-[#5C5346] mb-2">
              Paste your actual Vitest / Jest / Pytest output. Missions cannot be marked Ready for Client Delivery without verified passing test output.
            </p>
            <textarea
              rows={5}
              value={testOutput}
              onChange={(e) => setTestOutput(e.target.value)}
              placeholder="e.g. Test Files  2 passed (2)&#10;     Tests  8 passed (8)"
              className="w-full p-3 text-xs font-mono bg-[#1F2124] text-[#D7E0D5] border-2 border-[#23211E] rounded-sm focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs font-bold text-[#23211E] mb-1.5">
              Architecture &amp; Learning Reflection
            </label>
            <p className="text-[11px] text-[#5C5346] mb-2">
              Explain your key technical trade-off, how you handled deterministic vs LLM boundaries, and one edge case or bug you caught.
            </p>
            <textarea
              rows={4}
              value={learningReflection}
              onChange={(e) => setLearningReflection(e.target.value)}
              required
              placeholder="We separated deterministic validation from LLM synthesis because..."
              className="w-full p-3 text-xs bg-white border-2 border-[#23211E] rounded-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !learningReflection.trim()}
            className="btn-tactile-primary w-full py-2.5 text-sm"
          >
            {submitting ? 'Evaluating...' : 'Run Final FDE Evaluation'}
          </button>
        </form>

        {/* Right: Weighted 5-Pillar Scorecard */}
        <div className="lg:col-span-6 card-tactile p-6 space-y-5">
          {latest ? (
            <>
              <div className="flex items-center justify-between pb-4 border-b border-[#E4E4E7]">
                <div>
                  <div className="text-xs text-[#71717A]">Overall FDE Score</div>
                  <div className="text-3xl font-semibold text-[#111827] mt-0.5">
                    {latest.overallScore}/100
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${
                    latest.readinessTier === 'Ready for Client Delivery'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : latest.readinessTier === 'Needs Refinement'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {latest.readinessTier}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] flex items-center gap-2.5 text-xs">
                <ShieldCheck
                  className={`w-4 h-4 shrink-0 ${
                    latest.testEvidence.verifiedPassing ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                />
                <span className="text-[#3F3F46]">{latest.testEvidence.summary}</span>
              </div>

              <div className="space-y-3 text-xs">
                {[
                  { label: 'AI Engineering', data: latest.weights.aiEngineering },
                  { label: 'Problem Solving', data: latest.weights.problemSolving },
                  { label: 'Client Communication', data: latest.weights.clientCommunication },
                  { label: 'Solution Delivery', data: latest.weights.solutionDelivery },
                  { label: 'Business Understanding', data: latest.weights.businessUnderstanding },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between mb-1">
                      <span className="font-medium text-[#111827]">
                        {row.label} ({row.data.weight}%)
                      </span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {row.data.score}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F4F4F5] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          row.data.score >= 75
                            ? 'bg-emerald-600'
                            : row.data.score >= 55
                            ? 'bg-indigo-600'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${row.data.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E4E4E7] text-xs">
                <div>
                  <div className="flex items-center gap-1 font-semibold text-emerald-700 mb-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Strengths
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                    {latest.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="flex items-center gap-1 font-semibold text-amber-700 mb-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Gaps
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                    {latest.gaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : (
            <div className="h-full flex items-center justify-center p-8 text-center border border-dashed border-[#E4E4E7] rounded-xl text-xs text-[#71717A]">
              Submit your test execution output and technical reflection to generate your weighted FDE Evaluation Report.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
