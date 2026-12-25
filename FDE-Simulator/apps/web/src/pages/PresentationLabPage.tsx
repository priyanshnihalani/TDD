import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Presentation,
  RotateCcw,
  Send,
  ThumbsUp,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { PresentationQuestion, PresentationSession } from '../types';
import { ClientIllustration, CharacterInteractionState } from '../components/client/ClientIllustration';
import { SystemStatusBanner } from '../components/ui/SystemStatusBanner';
import { ArchitectureLineDiagram } from '../components/illustrations/PapercraftArt';

export const PresentationLabPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { missions, personas, fetchInitialData } = useAppStore();

  const [session, setSession] = useState<PresentationSession | null>(null);
  const [questions, setQuestions] = useState<PresentationQuestion[]>([]);
  const [answer, setAnswer] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (missions.length === 0) fetchInitialData();
  }, [fetchInitialData, missions.length]);

  useEffect(() => {
    if (!id) return;
    api.getPresentation(id).then((res) => {
      setSession(res.session);
      setQuestions(res.questions);
    });
  }, [id]);

  const mission = missions.find((m) => m.id === id || m.slug === id);
  const persona = personas.find((p) => p.id === session?.personaId);

  if (!session || !mission || !persona) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-[#71717A]">
        Preparing Solution Presentation Lab...
      </div>
    );
  }

  const activeQuestion = questions[session.currentQuestionIndex];
  const latestTurn = session.turns[session.turns.length - 1];

  const interactionState: CharacterInteractionState = sending
    ? 'thinking'
    : answer.trim().length > 0
    ? 'listening'
    : latestTurn && latestTurn.evaluation.overallScore >= 75
    ? 'celebrating'
    : latestTurn && latestTurn.evaluation.overallScore < 55
    ? 'challenging'
    : 'idle';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim() || sending || session.completed) return;
    setSending(true);
    try {
      const res = await api.submitPresentationAnswer(mission.id, answer);
      setSession(res.session);
      setAnswer('');
    } finally {
      setSending(false);
    }
  };

  const handleRestart = async () => {
    const res = await api.getPresentation(mission.id, true);
    setSession(res.session);
    setQuestions(res.questions);
    setAnswer('');
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F3EFE6] text-[#23211E] lg:overflow-hidden">
      {/* Kraft Top Bar */}
      <header className="h-14 shrink-0 bg-[#E3D8C5] border-b-2 border-[#23211E] px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/missions/${mission.id}/build`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] font-mono text-xs font-bold text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Build Workspace
          </Link>
          <span className="text-[#23211E]/35 font-bold">/</span>
          <h1 className="text-sm sm:text-base font-extrabold text-[#23211E] truncate flex items-center gap-2">
            <Presentation className="w-4 h-4 text-[#2E5E4E]" />
            {mission.title} — Executive Presentation Lab
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs font-bold text-[#3E3A34]">
            Avg Defense: <strong className="text-[#2E5E4E]">{session.averageScore}/100</strong>
          </span>
          <button
            onClick={handleRestart}
            className="btn-tactile-secondary"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Defense
          </button>
          <Link
            to={`/missions/${mission.id}/evaluate`}
            className="btn-tactile-primary"
          >
            Final Evaluation
          </Link>
        </div>
      </header>
      <SystemStatusBanner />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Defense Topics */}
        <aside className="lg:col-span-3 border-r-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-4 space-y-4">
          <div className="p-3 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9C5B2E]">
              Executive Q&amp;A Topics
            </div>
            <p className="text-[11px] text-[#3E3A34] mt-1">
              Defend your architecture, reliability, cost, and business outcomes.
            </p>
          </div>

          <div className="space-y-1.5">
            {questions.map((q, idx) => {
              const answered = idx < session.turns.length;
              const isCurrent = idx === session.currentQuestionIndex && !session.completed;
              return (
                <div
                  key={q.id}
                  className={`p-2.5 rounded-sm border-2 text-xs flex items-start gap-2 ${
                    isCurrent
                      ? 'bg-white border-[#215294] text-[#23211E] shadow-[2px_2px_0_0_#215294]'
                      : answered
                      ? 'bg-[#ECF2EE] border-[#2E5E4E] text-[#23211E]'
                      : 'bg-[#FAF6EC]/70 border-[#23211E]/30 text-[#5C5346]'
                  }`}
                >
                  {answered ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#D4D4D8] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-medium">
                      Q{idx + 1}. {q.focusArea}
                    </div>
                    {answered && (
                      <div className="text-[10px] font-mono text-emerald-700 mt-0.5">
                        Score: {session.turns[idx].evaluation.overallScore}/100
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER: Stakeholder Stage + Active Question + Answer Box */}
        <main
          className="lg:col-span-5 flex flex-col min-h-[500px] lg:min-h-0 bg-[#F3EFE6]"
          style={{
            backgroundImage: 'radial-gradient(#D8D0C1 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          <div className="shrink-0 bg-[#DFD4C1] border-b-2 border-[#23211E] px-5 py-4 flex items-center gap-4">
            <ClientIllustration
              roleType={persona.roleType}
              emotion={session.currentEmotion}
              name={persona.name}
              designation={persona.designation}
              company={persona.company}
              size="sm"
              showHeader={true}
              interactionState={interactionState}
              reactionDelta={latestTurn ? latestTurn.evaluation.overallScore : null}
            />
            <div className="flex-1 bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm p-3.5 text-xs text-[#23211E] leading-relaxed shadow-[3px_3px_0_0_rgba(35,33,30,0.18)]">
              {session.completed ? (
                <span>
                  “Thank you for walking through all 8 questions. Your average defense score was{' '}
                  <strong>{session.averageScore}/100</strong>.”
                </span>
              ) : (
                <>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#215294] mb-1">
                    Question {session.currentQuestionIndex + 1} of {questions.length} ·{' '}
                    {activeQuestion?.focusArea}
                  </div>
                  <p className="text-sm font-bold text-[#23211E]">
                    “{activeQuestion?.question}”
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <ArchitectureLineDiagram architectureType={mission.architectureType} />
            {session.turns.map((turn) => (
              <div key={turn.id} className="space-y-2">
                <div className="bg-white border border-[#E4E4E7] rounded-xl p-3.5 text-xs">
                  <div className="font-semibold text-[#71717A] mb-1">
                    {persona.name} asked:
                  </div>
                  <div className="text-[#111827]">{turn.question}</div>
                </div>
                <div className="bg-[#111827] text-white rounded-xl p-3.5 text-xs ml-6">
                  <div className="opacity-70 mb-1">Your defense:</div>
                  <div>{turn.developerAnswer}</div>
                </div>
                <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-3 text-xs text-[#312E81]">
                  <strong>Client reaction:</strong> {turn.clientReaction}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="shrink-0 bg-white border-t border-[#E4E4E7] p-4 space-y-2"
          >
            <textarea
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={sending || session.completed}
              placeholder={
                session.completed
                  ? 'Defense complete! Click Restart Defense to practice again.'
                  : 'Present your technical and business defense clearly (include mechanisms, trade-offs, and fallbacks)...'
              }
              className="w-full p-3 text-sm bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm focus:outline-none focus:bg-white"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending || session.completed || !answer.trim()}
                className="btn-tactile-primary"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Evaluating...' : 'Submit Defense'}
              </button>
            </div>
          </form>
        </main>

        {/* RIGHT: 5-Axis Evaluation Breakdown */}
        <aside className="lg:col-span-4 border-l-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-5 space-y-5">
          <div className="p-3.5 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E]">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#23211E]">
              Presentation Evaluation
            </div>
            <p className="text-[11px] text-[#4A463F] mt-0.5">
              Scored on substance, clarity, limitation honesty, and business value—not buzzwords.
            </p>
          </div>

          {latestTurn ? (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-3">
                {[
                  { label: 'Clarity', val: latestTurn.evaluation.clarity },
                  { label: 'Technical Accuracy', val: latestTurn.evaluation.technicalAccuracy },
                  { label: 'Business Communication', val: latestTurn.evaluation.businessCommunication },
                  { label: 'Limitation Honesty', val: latestTurn.evaluation.limitationHonesty },
                  { label: 'Decision Defense', val: latestTurn.evaluation.decisionDefense },
                ].map((metric) => (
                  <div key={metric.label}>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#52525B]">{metric.label}</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {metric.val}/100
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E4E4E7] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          metric.val >= 75
                            ? 'bg-emerald-600'
                            : metric.val >= 55
                            ? 'bg-indigo-600'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${metric.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700 mb-1.5">
                  <ThumbsUp className="w-3.5 h-3.5" />
                  Strengths
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                  {latestTurn.evaluation.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              {latestTurn.evaluation.improvements.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-amber-700 mb-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Improvements
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                    {latestTurn.evaluation.improvements.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 text-center border border-dashed border-[#E4E4E7] rounded-xl text-xs text-[#71717A]">
              Answer the stakeholder’s first question to see your 5-axis presentation evaluation.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
