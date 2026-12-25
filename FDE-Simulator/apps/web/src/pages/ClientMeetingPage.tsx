import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Send,
  RotateCcw,
  Sparkles,
  FileText,
  Code2,
  ThumbsUp,
  AlertTriangle,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  AudioLines,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ClientIllustration, CharacterInteractionState } from '../components/client/ClientIllustration';
import { EngagementStage } from '../types';
import { SystemStatusBanner } from '../components/ui/SystemStatusBanner';
import { useVoiceConversation } from '../hooks/useVoiceConversation';

const STAGES: { id: EngagementStage; label: string }[] = [
  { id: 'discovery', label: 'Discovery' },
  { id: 'proposal', label: 'Proposal' },
  { id: 'alignment', label: 'Alignment' },
  { id: 'build', label: 'Build' },
  { id: 'present', label: 'Present' },
  { id: 'handover', label: 'Handover' },
];

const QUICK_PROMPTS = [
  'What are the top ticket/document categories and edge cases today?',
  'What security, PII, or compliance constraints must we enforce?',
  'What requires human approval vs automated handling?',
  'How does this integrate with your existing APIs or ERP?',
];

export const ClientMeetingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    missions,
    personas,
    activeSession,
    loading,
    sending,
    fetchInitialData,
    startOrResumeMeeting,
    sendMeetingMessage,
    updateActiveSession,
  } = useAppStore();

  const [input, setInput] = useState('');
  const [rightTab, setRightTab] = useState<'notes' | 'tech'>('notes');
  const [notesDraft, setNotesDraft] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (missions.length === 0) {
      fetchInitialData();
    }
  }, [fetchInitialData, missions.length]);

  useEffect(() => {
    if (id) {
      startOrResumeMeeting(id);
    }
  }, [id, startOrResumeMeeting]);

  useEffect(() => {
    if (activeSession) {
      setNotesDraft(activeSession.meetingNotes.customNotes || '');
    }
  }, [activeSession?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length]);

  const latestClientMessage = [...(activeSession?.messages ?? [])]
    .reverse()
    .find((m) => m.sender === 'client');

  const mission = missions.find((m) => m.id === id || m.slug === id);
  const persona = personas.find((p) => p.id === activeSession?.personaId);

  const voice = useVoiceConversation({
    roleType: persona?.roleType ?? 'cto',
    onFinalTranscript: async (transcript) => {
      if (!activeSession) return;
      await sendMeetingMessage(activeSession.id, transcript);
    },
  });

  useEffect(() => {
    if ((voice.voiceOutputEnabled || voice.voiceModeActive) && latestClientMessage) {
      voice.speakText(latestClientMessage.content);
    }
  }, [latestClientMessage?.id]);

  if (loading || !activeSession || !mission || !persona) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-[#71717A]">
        Preparing client meeting room...
      </div>
    );
  }

  const latestFeedback = [...activeSession.messages]
    .reverse()
    .find((m) => m.sender === 'developer' && m.feedback)?.feedback;

  const interactionState: CharacterInteractionState = sending
    ? 'thinking'
    : voice.listening || input.trim().length > 0
    ? 'listening'
    : latestFeedback && latestFeedback.scoreDelta > 0
    ? 'celebrating'
    : latestFeedback && latestFeedback.scoreDelta < 0
    ? 'challenging'
    : 'idle';

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    await sendMeetingMessage(activeSession.id, text);
  };

  const handleNewAttempt = async () => {
    if (!id) return;
    await startOrResumeMeeting(id, persona.id, true);
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F3EFE6] text-[#23211E] lg:overflow-hidden">
      {/* Kraft Top Bar */}
      <header className="h-14 shrink-0 bg-[#E3D8C5] border-b-2 border-[#23211E] px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/missions/${mission.id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] font-mono text-xs font-bold text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Mission Brief
          </Link>
          <span className="text-[#23211E]/35 font-bold">/</span>
          <h1 className="text-sm font-extrabold text-[#23211E] truncate">{mission.title}</h1>
          <span className="text-[11px] px-2 py-0.5 rounded-sm bg-[#215294] border border-[#23211E] text-[#FAF8F2] font-mono font-bold shrink-0">
            Attempt #{activeSession.attemptNumber}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden md:flex items-center gap-1 bg-[#FAF6EC] border-2 border-[#23211E] p-1 rounded-sm">
            {STAGES.map((st) => (
              <button
                key={st.id}
                onClick={() => updateActiveSession(activeSession.id, { stage: st.id })}
                className={`cursor-pointer px-2.5 py-1 rounded-sm font-mono text-[10px] font-bold transition-colors ${
                  activeSession.stage === st.id
                    ? 'bg-[#2E5E4E] text-[#FAF8F2]'
                    : 'text-[#4A463F] hover:text-[#23211E]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <Link
            to={`/missions/${mission.id}/build`}
            className="btn-tactile-secondary"
          >
            <Code2 className="w-3.5 h-3.5" />
            Build Workspace
          </Link>

          <button
            onClick={handleNewAttempt}
            title="Start a fresh practice attempt"
            className="btn-tactile-secondary"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Attempt
          </button>
        </div>
      </header>
      <SystemStatusBanner
        extraError={voice.voiceError}
        onDismissExtra={() => voice.setVoiceError(null)}
      />

      {/* 3-Column Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT COLUMN: Agenda, Client Info, Discovered Requirements */}
        <aside className="lg:col-span-3 border-r-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-4 space-y-5">
          {/* Client Info */}
          <div className="p-3.5 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] space-y-2 shadow-[2px_3px_0_0_rgba(35,33,30,0.15)]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9C5B2E]">
              Stakeholder Profile
            </div>
            <div className="text-xs text-[#52525B]">
              <span className="font-medium text-[#111827]">{persona.name}</span> · {persona.designation}
            </div>
            <div className="text-[11px] text-[#71717A]">{persona.personality}</div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="text-[10px] px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-[#52525B]">
                Tech: {persona.technicalLevel}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-white border border-[#E4E4E7] text-[#52525B]">
                {persona.deadline}
              </span>
            </div>
          </div>

          {/* Meeting Agenda */}
          <div>
            <div className="text-xs font-semibold text-[#111827] mb-2">Meeting Agenda</div>
            <div className="space-y-1.5">
              {activeSession.agendaProgress.map((item) => (
                <button
                  key={item.id}
                  onClick={() =>
                    updateActiveSession(activeSession.id, { toggleAgendaId: item.id })
                  }
                  className="w-full flex items-start gap-2 text-left p-2 rounded-lg hover:bg-[#FAFAFA] transition-colors"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#D4D4D8] shrink-0 mt-0.5" />
                  )}
                  <span
                    className={`text-xs leading-snug ${
                      item.completed ? 'line-through text-[#71717A]' : 'text-[#3F3F46]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Discovered Requirements */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#111827]">
                Requirements Discovered
              </span>
              <span className="text-[11px] font-mono text-indigo-600 font-medium">
                {activeSession.discoveredReqIds.length}/{mission.discoverableRequirements.length}
              </span>
            </div>
            <div className="space-y-2">
              {mission.discoverableRequirements.map((req) => {
                const unlocked = activeSession.discoveredReqIds.includes(req.id);
                return (
                  <div
                    key={req.id}
                    className={`p-2.5 rounded-sm border-2 text-xs ${
                      unlocked
                        ? 'bg-[#ECF2EE] border-[#2E5E4E] text-[#23211E] shadow-[2px_2px_0_0_#2E5E4E]'
                        : 'bg-[#FAF6EC]/75 border-dashed border-[#23211E]/30 text-[#5C5346]'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span>{unlocked ? req.label : `Hidden ${req.category.replace('_', ' ')} detail`}</span>
                    </div>
                    {unlocked && (
                      <p className="text-[11px] text-[#3E3A34] mt-1 leading-relaxed">
                        {req.detail}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: Client Illustration + Speech Bubble + Chat + Input */}
        <main
          className="lg:col-span-6 flex flex-col min-h-[520px] lg:min-h-0 bg-[#F3EFE6]"
          style={{
            backgroundImage: 'radial-gradient(#D8D0C1 1px, transparent 1px)',
            backgroundSize: '16px 16px',
          }}
        >
          {/* Client Stage */}
          <div className="shrink-0 bg-[#DFD4C1] border-b-2 border-[#23211E] px-6 py-4 flex flex-col sm:flex-row items-center gap-5">
            <ClientIllustration
              roleType={persona.roleType}
              emotion={activeSession.currentEmotion}
              name={persona.name}
              designation={persona.designation}
              company={persona.company}
              size="md"
              showHeader={true}
              interactionState={interactionState}
              reactionDelta={latestFeedback?.scoreDelta ?? null}
            />

            {/* Contextual Speech Bubble */}
            {latestClientMessage && (
              <div className="flex-1 relative bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm p-4 shadow-[3px_3px_0_0_rgba(35,33,30,0.18)]">
                <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#5C5346] mb-1">
                  <span>Latest from {persona.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      voice.speaking
                        ? voice.stopSpeaking()
                        : voice.speakText(latestClientMessage.content)
                    }
                    className="cursor-pointer inline-flex items-center gap-1 text-[11px] text-[#215294] hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {voice.speaking ? 'Stop' : `Listen (${voice.activeVoiceLabel})`}
                  </button>
                </div>
                <p className="text-sm text-[#23211E] leading-relaxed font-medium">
                  “{latestClientMessage.content}”
                </p>
              </div>
            )}
          </div>

          {/* Conversation History */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {activeSession.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'developer' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-sm border-2 border-[#23211E] px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'developer'
                      ? 'bg-[#2E5E4E] text-[#FAF8F2] shadow-[2px_3px_0_0_#23211E]'
                      : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_3px_0_0_rgba(35,33,30,0.16)]'
                  }`}
                >
                  <div className="font-mono text-[10px] font-bold opacity-75 mb-1 flex items-center justify-between gap-3">
                    <span>{msg.sender === 'developer' ? 'YOU · SOLUTION ENGINEER' : persona.name.toUpperCase()}</span>
                    {msg.emotionAfter && (
                      <span className="capitalize">Emotion: {msg.emotionAfter}</span>
                    )}
                  </div>
                  <p>{msg.content}</p>
                </div>

                {msg.discoveredItems && msg.discoveredItems.length > 0 && (
                  <div className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#FAF8F2] bg-[#215294] px-2.5 py-0.5 rounded-sm border border-[#23211E]">
                    <Sparkles className="w-3 h-3" />
                    Unlocked {msg.discoveredItems.length} requirement(s)
                  </div>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Bottom Composer */}
          <div className="shrink-0 bg-[#E3D8C5] border-t-2 border-[#23211E] p-4 space-y-2.5">
            {voice.voiceError && (
              <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
                <span>{voice.voiceError}</span>
                <button
                  type="button"
                  onClick={() => voice.setVoiceError(null)}
                  className="text-[11px] font-medium underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            {(voice.listening || voice.speaking || voice.voiceModeActive) && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#22252A] text-[#F7F5EF] text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      voice.listening
                        ? 'bg-[#C5D96A] animate-pulse'
                        : voice.speaking
                        ? 'bg-[#B7CBDD] animate-pulse'
                        : 'bg-[#A8B6A0]'
                    }`}
                  />
                  <span className="truncate">
                    {voice.listening
                      ? voice.liveTranscript
                        ? `Hearing: “${voice.liveTranscript}”`
                        : 'Listening — speak now...'
                      : voice.speaking
                      ? `${persona.name} is speaking...`
                      : 'Voice Mode ready'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {voice.listening && (
                    <>
                      <button
                        type="button"
                        onClick={voice.stopAndSendListening}
                        className="px-2 py-0.5 rounded bg-[#C5D96A] text-[#22252A] font-medium text-[11px]"
                      >
                        Send Voice
                      </button>
                      <button
                        type="button"
                        onClick={voice.cancelListening}
                        className="px-2 py-0.5 rounded bg-white/15 text-white text-[11px]"
                      >
                        Turn Off Mic
                      </button>
                    </>
                  )}
                  {voice.speaking && (
                    <button
                      type="button"
                      onClick={voice.stopSpeaking}
                      className="px-2 py-0.5 rounded bg-white/15 text-white text-[11px]"
                    >
                      Stop Audio
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick Discovery Prompts (Wrapped cleanly inside center stage) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_PROMPTS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setInput(q)}
                  className="cursor-pointer text-left text-[11px] px-2.5 py-1 rounded-sm bg-[#FAF6EC] border border-[#23211E]/45 font-medium text-[#23211E] hover:bg-white hover:border-[#23211E] transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <button
                type="button"
                onClick={voice.toggleVoiceMode}
                title={
                  voice.voiceModeActive
                    ? 'Stop live Voice Conversation Mode'
                    : 'Start Voice Mode (speak & hear replies automatically)'
                }
                className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-2.5 rounded-sm border-2 border-[#23211E] text-xs font-bold transition-colors shrink-0 ${
                  voice.voiceModeActive
                    ? 'bg-[#23211E] text-[#C5D96A]'
                    : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
                }`}
              >
                <AudioLines className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {voice.voiceModeActive
                    ? voice.listening
                      ? 'Listening...'
                      : voice.speaking
                      ? 'Speaking...'
                      : 'Voice On'
                    : 'Voice Mode'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => (voice.listening ? voice.cancelListening() : voice.startListening())}
                title={voice.listening ? 'Turn off microphone' : 'Start voice input'}
                className={`cursor-pointer p-2.5 rounded-sm border-2 border-[#23211E] text-xs transition-colors shrink-0 ${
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
                title={
                  voice.voiceOutputEnabled
                    ? `Mute ${persona.name}'s voice (${voice.activeVoiceLabel})`
                    : `Auto-speak replies as ${persona.name} (${voice.activeVoiceLabel})`
                }
                className={`cursor-pointer p-2.5 rounded-sm border-2 border-[#23211E] text-xs transition-colors shrink-0 ${
                  voice.voiceOutputEnabled
                    ? 'bg-[#ECF2EE] text-[#2E5E4E]'
                    : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
                }`}
              >
                {voice.voiceOutputEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask ${persona.name} a discovery question or address their concern...`}
                disabled={sending}
                className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF6EC] border-2 border-[#23211E] rounded-sm focus:outline-none focus:bg-white"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="btn-tactile-primary shrink-0"
              >
                <Send className="w-4 h-4" />
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </div>
        </main>

        {/* RIGHT COLUMN: Meeting Notes / Technical Spec + Live Feedback */}
        <aside className="lg:col-span-3 border-l-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-4 space-y-5">
          {/* Switcher */}
          <div className="grid grid-cols-2 gap-1 bg-[#DFD4C1] border-2 border-[#23211E] p-1 rounded-sm">
            <button
              onClick={() => setRightTab('notes')}
              className={`cursor-pointer inline-flex items-center justify-center gap-1.5 py-1.5 rounded-sm font-mono text-[11px] font-bold ${
                rightTab === 'notes' ? 'bg-[#FAF6EC] text-[#23211E] border border-[#23211E]' : 'text-[#4A463F]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Meeting Notes
            </button>
            <button
              onClick={() => setRightTab('tech')}
              className={`cursor-pointer inline-flex items-center justify-center gap-1.5 py-1.5 rounded-sm font-mono text-[11px] font-bold ${
                rightTab === 'tech' ? 'bg-[#FAF6EC] text-[#23211E] border border-[#23211E]' : 'text-[#4A463F]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Tech Spec
            </button>
          </div>

          {/* Client Satisfaction Meter */}
          <div className="p-4 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] shadow-[2px_3px_0_0_rgba(35,33,30,0.16)]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-mono font-bold uppercase text-[#23211E]">Client Trust Meter</span>
              <span className="font-mono font-extrabold text-[#2E5E4E]">
                {activeSession.satisfactionScore}/100
              </span>
            </div>
            <div className="h-3 rounded-sm bg-[#E3D8C5] border border-[#23211E] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  activeSession.satisfactionScore >= 70
                    ? 'bg-[#2E5E4E]'
                    : activeSession.satisfactionScore >= 45
                    ? 'bg-[#215294]'
                    : 'bg-[#B9382C]'
                }`}
                style={{ width: `${activeSession.satisfactionScore}%` }}
              />
            </div>
          </div>

          {rightTab === 'notes' ? (
            <div className="space-y-4 text-xs">
              <div>
                <div className="font-semibold text-[#111827] mb-1">Budget & Timeline</div>
                <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7] space-y-1 text-[#52525B]">
                  <div>
                    <strong>Budget:</strong> {activeSession.meetingNotes.budgetNotes}
                  </div>
                  <div>
                    <strong>Timeline:</strong> {activeSession.meetingNotes.timelineNotes}
                  </div>
                </div>
              </div>

              {/* Latest Turn Coaching Feedback */}
              {latestFeedback && (
                <div className="p-3.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] space-y-2.5">
                  <div className="font-semibold text-[#111827]">
                    Live Communication Feedback
                  </div>
                  {latestFeedback.whatWorked.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-emerald-700 font-medium">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        What worked
                      </div>
                      <ul className="list-disc pl-4 text-[#52525B] space-y-0.5">
                        {latestFeedback.whatWorked.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {latestFeedback.whatNeedsImprovement.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-amber-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Needs improvement
                      </div>
                      <ul className="list-disc pl-4 text-[#52525B] space-y-0.5">
                        {latestFeedback.whatNeedsImprovement.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#E4E4E7] text-[11px] text-[#3F3F46]">
                    <strong>Suggested next move:</strong> {latestFeedback.suggestedImprovement}
                  </div>
                </div>
              )}

              {/* Scratchpad Notes */}
              <div>
                <label className="font-semibold text-[#111827] block mb-1.5">
                  Your Meeting Notes
                </label>
                <textarea
                  rows={5}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={() =>
                    updateActiveSession(activeSession.id, {
                      meetingNotes: { customNotes: notesDraft },
                    })
                  }
                  placeholder="Capture key constraints, APIs, and follow-up items..."
                  className="w-full p-2.5 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <div className="font-semibold text-[#111827] mb-1">Architecture Fit</div>
                <p className="text-[#52525B] p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E4E4E7]">
                  {mission.architectureType}
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#111827] mb-1">Technical Constraints</div>
                <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                  {mission.constraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[#111827] mb-1">Acceptance Criteria</div>
                <ul className="list-disc pl-4 space-y-1 text-[#52525B]">
                  {mission.acceptanceCriteria.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
