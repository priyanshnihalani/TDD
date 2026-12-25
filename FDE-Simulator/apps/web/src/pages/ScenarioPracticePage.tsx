import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  RotateCcw,
  Send,
  ThumbsUp,
  AlertTriangle,
  Sparkles,
  AudioLines,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { ClientScenario, ScenarioAttempt } from '../types';
import { ClientIllustration, CharacterInteractionState } from '../components/client/ClientIllustration';
import { SystemStatusBanner } from '../components/ui/SystemStatusBanner';
import { useVoiceConversation } from '../hooks/useVoiceConversation';

export const ScenarioPracticePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { personas, fetchInitialData } = useAppStore();

  const [scenario, setScenario] = useState<ClientScenario | null>(null);
  const [attempts, setAttempts] = useState<ScenarioAttempt[]>([]);
  const [activeAttempt, setActiveAttempt] = useState<ScenarioAttempt | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (personas.length === 0) fetchInitialData();
  }, [fetchInitialData, personas.length]);

  useEffect(() => {
    if (!id) return;
    api.getScenarioDetail(id).then(async ({ scenario: sc, attempts: list }) => {
      setScenario(sc);
      if (list.length > 0) {
        setAttempts(list);
        setActiveAttempt(list[0]);
      } else {
        const created = await api.startScenarioAttempt(sc.id);
        setAttempts([created]);
        setActiveAttempt(created);
      }
    });
  }, [id]);

  const persona = personas.find((p) => p.id === scenario?.personaId);

  const sendScenarioText = async (text: string) => {
    if (!activeAttempt || !text.trim() || sending) return;
    setSending(true);
    try {
      const res = await api.sendScenarioMessage(activeAttempt.id, text);
      setActiveAttempt(res.attempt);
      setAttempts((prev) =>
        prev.map((a) => (a.id === res.attempt.id ? res.attempt : a))
      );
      setInput('');
    } finally {
      setSending(false);
    }
  };

  const voice = useVoiceConversation({
    roleType: persona?.roleType ?? 'business_owner',
    onFinalTranscript: async (t) => {
      await sendScenarioText(t);
    },
  });

  const latestClientMsg = activeAttempt
    ? [...activeAttempt.messages].reverse().find((m) => m.sender === 'client')
    : undefined;

  useEffect(() => {
    if ((voice.voiceOutputEnabled || voice.voiceModeActive) && latestClientMsg) {
      voice.speakText(latestClientMsg.content);
    }
  }, [latestClientMsg?.id]);

  if (!scenario || !activeAttempt || !persona) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-[#71717A]">
        Loading scenario drill...
      </div>
    );
  }

  const latestDevMessage = [...activeAttempt.messages]
    .reverse()
    .find((m) => m.sender === 'developer' && m.feedback);

  const interactionState: CharacterInteractionState = sending
    ? 'thinking'
    : input.trim().length > 0
    ? 'listening'
    : latestDevMessage?.feedback && latestDevMessage.feedback.scoreDelta > 0
    ? 'celebrating'
    : latestDevMessage?.feedback && latestDevMessage.feedback.scoreDelta < 0
    ? 'challenging'
    : 'idle';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendScenarioText(input);
  };

  const handleRepeatScenario = async () => {
    const created = await api.startScenarioAttempt(scenario.id);
    setAttempts((prev) => [created, ...prev]);
    setActiveAttempt(created);
    setInput('');
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F3EFE6] text-[#23211E] lg:overflow-hidden">
      {/* Kraft Top Bar */}
      <header className="h-14 shrink-0 bg-[#E3D8C5] border-b-2 border-[#23211E] px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/scenarios"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] font-mono text-xs font-bold text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Scenarios
          </Link>
          <span className="text-[#23211E]/35 font-bold">/</span>
          <h1 className="text-sm font-extrabold text-[#23211E] truncate">
            {scenario.title}
          </h1>
          <span className="text-[11px] px-2 py-0.5 rounded-sm bg-[#215294] border border-[#23211E] text-[#FAF8F2] font-mono font-bold shrink-0">
            Attempt #{activeAttempt.attemptNumber}
          </span>
        </div>

        <button
          onClick={handleRepeatScenario}
          className="btn-tactile-secondary shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Repeat Scenario
        </button>
      </header>
      <SystemStatusBanner
        extraError={voice.voiceError}
        onDismissExtra={() => voice.setVoiceError(null)}
      />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Dossier Objective, Rubric Checklist & Attempt History */}
        <aside className="lg:col-span-3 border-r-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-4 space-y-5">
          <div className="p-3.5 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] shadow-[2px_3px_0_0_rgba(35,33,30,0.16)]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9C5B2E] mb-1">
              Scenario Objective
            </div>
            <p className="text-xs text-[#3E3A34] leading-relaxed">
              {scenario.contextSummary}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#23211E]">
                Communication Rubric
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-[#2E5E4E] text-[#FAF8F2] font-mono text-[10px] font-bold">
                {activeAttempt.matchedRubricIds.length}/{scenario.rubricChecks.length}
              </span>
            </div>
            <div className="space-y-2">
              {scenario.rubricChecks.map((chk) => {
                const hit = activeAttempt.matchedRubricIds.includes(chk.id);
                return (
                  <div
                    key={chk.id}
                    className={`p-2.5 rounded-sm border-2 text-xs flex items-start gap-2 transition-all ${
                      hit
                        ? 'bg-[#ECF2EE] border-[#2E5E4E] text-[#23211E] shadow-[2px_2px_0_0_#2E5E4E]'
                        : 'bg-[#FAF6EC] border-[#23211E]/35 text-[#4A463F]'
                    }`}
                  >
                    {hit ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2E5E4E] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#8C7E6A] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold">{chk.label}</div>
                      <div className="font-mono text-[10px] text-[#6E6A61] mt-0.5">
                        Weight: {chk.weight}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attempt Improvement Tracker */}
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#23211E] mb-2">
              Attempt History
            </div>
            <div className="space-y-1.5">
              {attempts.map((att) => (
                <button
                  key={att.id}
                  onClick={() => setActiveAttempt(att)}
                  className={`cursor-pointer w-full flex items-center justify-between px-3 py-2 rounded-sm border-2 text-xs font-bold transition-all ${
                    att.id === activeAttempt.id
                      ? 'bg-[#23211E] text-[#FAF8F2] border-[#23211E] shadow-[2px_2px_0_0_#9C5B2E]'
                      : 'bg-[#FAF6EC] text-[#23211E] border-[#23211E]/35 hover:border-[#23211E]'
                  }`}
                >
                  <span>Attempt #{att.attemptNumber}</span>
                  <span className="font-mono font-bold">{att.score}/100</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER: Client Illustration + Conversation */}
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
              emotion={activeAttempt.currentEmotion}
              name={persona.name}
              designation={persona.designation}
              company={persona.company}
              size="sm"
              showHeader={true}
              interactionState={interactionState}
              reactionDelta={latestDevMessage?.feedback?.scoreDelta ?? null}
            />
            <div className="flex-1 bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm p-3.5 text-xs text-[#23211E] font-medium leading-relaxed shadow-[3px_3px_0_0_rgba(35,33,30,0.18)]">
              “
              {[...activeAttempt.messages]
                .reverse()
                .find((m) => m.sender === 'client')?.content}
              ”
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {activeAttempt.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'developer' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-sm border-2 border-[#23211E] px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'developer'
                      ? 'bg-[#2E5E4E] text-[#FAF8F2] shadow-[2px_3px_0_0_#23211E]'
                      : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_3px_0_0_rgba(35,33,30,0.16)]'
                  }`}
                >
                  <div className="font-mono text-[10px] font-bold opacity-75 mb-1">
                    {msg.sender === 'developer' ? 'YOU · SOLUTION ENGINEER' : persona.name.toUpperCase()}
                  </div>
                  <p>{msg.content}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Rubric Quick-Prompt Chips + Composer */}
          <div className="shrink-0 bg-[#E3D8C5] border-t-2 border-[#23211E] p-3.5 space-y-2.5">
            {scenario.rubricChecks.some((c) => !activeAttempt.matchedRubricIds.includes(c.id)) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[9px] font-bold uppercase text-[#5C5346] mr-1">
                  Quick Angles:
                </span>
                {scenario.rubricChecks
                  .filter((c) => !activeAttempt.matchedRubricIds.includes(c.id))
                  .slice(0, 3)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setInput((prev) =>
                          prev.trim()
                            ? `${prev.trim()} Also, regarding ${c.label.toLowerCase()}...`
                            : `Could you walk me through ${c.label.toLowerCase()}?`
                        )
                      }
                      className="cursor-pointer px-2 py-0.5 rounded-sm bg-[#FAF6EC] border border-[#23211E]/50 font-mono text-[10px] font-semibold text-[#23211E] hover:border-[#23211E] hover:bg-white transition-colors"
                    >
                      + {c.label}
                    </button>
                  ))}
              </div>
            )}

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <button
                type="button"
                onClick={voice.toggleVoiceMode}
                title="Voice Mode (speak & hear replies)"
                className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-2.5 rounded-sm border-2 border-[#23211E] text-xs font-bold shrink-0 transition-all ${
                  voice.voiceModeActive
                    ? 'bg-[#23211E] text-[#C5D96A]'
                    : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
                }`}
              >
                <AudioLines className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {voice.voiceModeActive ? (voice.listening ? 'Listening...' : 'Voice On') : 'Voice'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => (voice.listening ? voice.cancelListening() : voice.startListening())}
                title={voice.listening ? 'Turn off microphone' : 'Start voice input'}
                className={`cursor-pointer p-2.5 rounded-sm border-2 border-[#23211E] shrink-0 transition-all ${
                  voice.listening
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
                }`}
              >
                {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={voice.toggleVoiceOutput}
                title={`Speak replies (${voice.activeVoiceLabel})`}
                className={`cursor-pointer p-2.5 rounded-sm border-2 border-[#23211E] shrink-0 transition-all ${
                  voice.voiceOutputEnabled
                    ? 'bg-[#ECF2EE] text-[#2E5E4E]'
                    : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
                }`}
              >
                {voice.voiceOutputEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write your response to the client..."
                disabled={sending}
                className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm focus:outline-none focus:bg-white"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="btn-tactile-primary shrink-0"
              >
                <Send className="w-4 h-4" />
                {sending ? 'Scoring...' : 'Respond'}
              </button>
            </form>
          </div>
        </main>

        {/* RIGHT: Structured Post-Response Dossier Feedback */}
        <aside className="lg:col-span-4 border-l-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-5 space-y-5">
          <div className="p-4 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] shadow-[3px_4px_0_0_rgba(35,33,30,0.18)]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-mono font-bold uppercase tracking-wider text-[#23211E]">
                Scenario Score
              </span>
              <span className="font-mono font-extrabold text-sm text-[#2E5E4E]">
                {activeAttempt.score}/100
              </span>
            </div>
            <div className="h-3 rounded-sm bg-[#E3D8C5] border border-[#23211E] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  activeAttempt.score >= 75
                    ? 'bg-[#2E5E4E]'
                    : activeAttempt.score >= 50
                    ? 'bg-[#215294]'
                    : 'bg-[#B9382C]'
                }`}
                style={{ width: `${activeAttempt.score}%` }}
              />
            </div>
          </div>

          {latestDevMessage?.feedback ? (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E]">
                <div className="font-mono text-[10px] font-bold uppercase text-[#9C5B2E] mb-1">
                  Your Response
                </div>
                <div className="text-[#23211E] italic leading-relaxed">
                  “{latestDevMessage.content}”
                </div>
              </div>

              <div className="p-3.5 rounded-sm bg-[#ECF2EE] border-2 border-[#2E5E4E]">
                <div className="flex items-center gap-1.5 font-mono font-bold text-[#2E5E4E] mb-1.5">
                  <ThumbsUp className="w-3.5 h-3.5" />
                  What worked
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[#23211E]">
                  {latestDevMessage.feedback.whatWorked.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>

              {latestDevMessage.feedback.whatNeedsImprovement.length > 0 && (
                <div className="p-3.5 rounded-sm bg-[#F7E8D8] border-2 border-[#9C5B2E]">
                  <div className="flex items-center gap-1.5 font-mono font-bold text-[#9C5B2E] mb-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    What needs improvement
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#4A2F1D]">
                    {latestDevMessage.feedback.whatNeedsImprovement.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-sm bg-[#1F2124] border-2 border-[#23211E] text-[#E6E1D6] space-y-1.5 shadow-[3px_3px_0_0_#23211E]">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  Benchmark Example
                </div>
                <p className="font-mono text-xs leading-relaxed">
                  “{latestDevMessage.feedback.suggestedImprovement}”
                </p>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center border-2 border-dashed border-[#23211E]/35 bg-[#FAF6EC] rounded-sm text-xs text-[#5C5346]">
              Submit your response to see structured feedback on what worked, what needs improvement, and a benchmark example.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
