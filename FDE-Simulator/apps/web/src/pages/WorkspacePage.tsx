import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Code2,
  Send,
  Sparkles,
  FolderGit2,
  ListChecks,
  Play,
} from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import {
  BuildWorkspaceState,
  DevPartnerMode,
  GuidanceLevel,
  SandboxRunResult,
} from '../types';
import { SystemStatusBanner } from '../components/ui/SystemStatusBanner';

const PARTNER_MODES: { id: DevPartnerMode; label: string; hint: string }[] = [
  { id: 'product_analyst', label: 'Product Analyst', hint: 'Clarifies business requirements' },
  { id: 'solution_architect', label: 'Solution Architect', hint: 'Architecture & trade-offs' },
  { id: 'coding_partner', label: 'Coding Partner', hint: 'Helps implement tasks' },
  { id: 'debugging_partner', label: 'Debugging Partner', hint: 'Root causes & errors' },
  { id: 'code_reviewer', label: 'Code Reviewer', hint: 'Quality, security & maintainability' },
  { id: 'technical_mentor', label: 'Technical Mentor', hint: 'Concepts & guided learning' },
];

const GUIDANCE_LEVELS: { id: GuidanceLevel; label: string }[] = [
  { id: 'independent', label: 'Independent' },
  { id: 'guided', label: 'Guided' },
  { id: 'mentor', label: 'Mentor' },
  { id: 'interview', label: 'Interview' },
];

export const WorkspacePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { missions, fetchInitialData } = useAppStore();

  const [workspace, setWorkspace] = useState<BuildWorkspaceState | null>(null);
  const [mode, setMode] = useState<DevPartnerMode>('solution_architect');
  const [guidanceLevel, setGuidanceLevel] = useState<GuidanceLevel>('guided');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [sandboxResult, setSandboxResult] = useState<SandboxRunResult | null>(null);
  const [runningSandbox, setRunningSandbox] = useState(false);
  const [deployChecks, setDeployChecks] = useState<Record<string, boolean>>({
    env: false,
    health: false,
    alerts: false,
    rollback: false,
  });
  const [ghUser, setGhUser] = useState('priyanshnihalani');
  const [ghRepos, setGhRepos] = useState<Array<{ name: string; fullName: string; language: string | null }>>([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [ghFiles, setGhFiles] = useState<Array<{ name: string; path: string; type: 'file' | 'dir' }>>([]);
  const [loadingGh, setLoadingGh] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (missions.length === 0) fetchInitialData();
  }, [fetchInitialData, missions.length]);

  useEffect(() => {
    if (!id) return;
    api.getWorkspace(id).then((ws) => {
      setWorkspace(ws);
      setCodeSnippet(ws.codeSnippet);
    });
  }, [id]);

  useEffect(() => {
    api
      .listGitHubRepos('priyanshnihalani')
      .then((res) => {
        setGhUser(res.username);
        setGhRepos(res.repos);
      })
      .catch((err) => {
        setGhError(err instanceof Error ? err.message : 'GitHub API error');
      });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [workspace?.messages.length]);

  const mission = missions.find((m) => m.id === id || m.slug === id);

  if (!workspace || !mission) {
    return (
      <div className="h-screen flex items-center justify-center text-sm text-[#71717A]">
        Loading Solution Building Workspace...
      </div>
    );
  }

  const completedTasks = workspace.tasks.filter((t) => t.completed).length;
  const progressPct = Math.round((completedTasks / Math.max(1, workspace.tasks.length)) * 100);

  const handleToggle = async (payload: Parameters<typeof api.updateWorkspace>[1]) => {
    const updated = await api.updateWorkspace(mission.id, payload);
    setWorkspace(updated);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    setSending(true);
    try {
      const res = await api.sendPartnerMessage(mission.id, {
        content: input,
        mode,
        guidanceLevel,
        codeContext: codeSnippet,
      });
      setWorkspace(res.workspace);
      setInput('');
    } finally {
      setSending(false);
    }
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
          <h1 className="text-sm font-extrabold text-[#23211E] truncate">
            {mission.title} — Build Workspace
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="font-mono text-xs font-bold text-[#3E3A34]">
            Progress: <strong className="text-[#2E5E4E]">{progressPct}%</strong> ({completedTasks}/{workspace.tasks.length})
          </div>
          <Link
            to={`/missions/${mission.id}/meeting`}
            className="btn-tactile-secondary"
          >
            Client Meeting
          </Link>
          <Link
            to={`/missions/${mission.id}/present`}
            className="btn-tactile-primary"
          >
            Presentation Lab
          </Link>
        </div>
      </header>
      <SystemStatusBanner extraError={ghError} onDismissExtra={() => setGhError(null)} />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Task Breakdown, Requirements & Deliverables */}
        <aside className="lg:col-span-3 border-r-2 border-[#23211E] bg-[#EDE7DA] overflow-y-auto p-4 space-y-5">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#23211E] mb-2">
              <ListChecks className="w-4 h-4 text-[#2E5E4E]" />
              MISSION TASK BREAKDOWN
            </div>
            <div className="space-y-1.5">
              {workspace.tasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => handleToggle({ toggleTaskId: task.id })}
                  className="w-full flex items-start gap-2 text-left p-2 rounded-lg hover:bg-[#FAFAFA] transition-colors"
                >
                  {task.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#D4D4D8] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div
                      className={`text-xs font-medium ${
                        task.completed ? 'line-through text-[#71717A]' : 'text-[#111827]'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">{task.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4E4E7]">
            <div className="text-xs font-semibold text-[#111827] mb-2">
              Technical Requirements
            </div>
            <div className="space-y-1.5">
              {mission.technicalRequirements.map((req, idx) => {
                const checked = workspace.checkedRequirementIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() => handleToggle({ toggleReqIndex: idx })}
                    className="w-full flex items-start gap-2 text-left p-1.5 rounded hover:bg-[#FAFAFA]"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#D4D4D8] shrink-0 mt-0.5" />
                    )}
                    <span className="text-xs text-[#52525B]">{req}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4E4E7]">
            <div className="text-xs font-semibold text-[#111827] mb-2">
              Deliverables Checklist
            </div>
            <div className="space-y-1.5">
              {mission.expectedDeliverables.map((del, idx) => {
                const checked = workspace.checkedDeliverableIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() => handleToggle({ toggleDeliverableIndex: idx })}
                    className="w-full flex items-start gap-2 text-left p-1.5 rounded hover:bg-[#FAFAFA]"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#D4D4D8] shrink-0 mt-0.5" />
                    )}
                    <span className="text-xs text-[#52525B]">{del}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER: Starter Project, Code Scratchpad & Acceptance Criteria */}
        <section className="lg:col-span-4 border-r border-[#E4E4E7] bg-[#FAFAFA] overflow-y-auto p-5 space-y-5">
          <div className="bg-white rounded-xl border border-[#E4E4E7] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
                <FolderGit2 className="w-4 h-4 text-[#71717A]" />
                GitHub Repo ({ghUser})
              </div>
              {loadingGh && <span className="text-[10px] text-[#71717A]">Loading...</span>}
            </div>
            <select
              value={selectedRepo}
              onChange={async (e) => {
                const repoName = e.target.value;
                setSelectedRepo(repoName);
                if (!repoName) {
                  setGhFiles([]);
                  return;
                }
                setLoadingGh(true);
                try {
                  const entries = await api.listGitHubContents(ghUser, repoName);
                  setGhFiles(entries);
                } finally {
                  setLoadingGh(false);
                }
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg"
            >
              <option value="">Select a repository from {ghUser}...</option>
              {ghRepos.map((r) => (
                <option key={r.fullName} value={r.name}>
                  {r.name} {r.language ? `(${r.language})` : ''}
                </option>
              ))}
            </select>
            {ghFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                {ghFiles.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={async () => {
                      if (f.type === 'dir') {
                        setLoadingGh(true);
                        try {
                          const entries = await api.listGitHubContents(ghUser, selectedRepo, f.path);
                          setGhFiles(entries);
                        } finally {
                          setLoadingGh(false);
                        }
                      } else {
                        setLoadingGh(true);
                        try {
                          const file = await api.getGitHubFile(ghUser, selectedRepo, f.path);
                          setCodeSnippet(file.content);
                          await handleToggle({ codeSnippet: file.content });
                        } finally {
                          setLoadingGh(false);
                        }
                      }
                    }}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7] text-[#3F3F46] hover:border-indigo-400 hover:text-indigo-700"
                  >
                    {f.type === 'dir' ? `${f.name}/` : f.name}
                  </button>
                ))}
              </div>
            )}
            <div className="pt-1 border-t border-[#F4F4F5]">
              <div className="text-[10px] text-[#71717A] mb-1">
                Starter spec: <code className="font-mono">{mission.starterProject.repoName}</code>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {mission.starterProject.files.map((f) => (
                  <code
                    key={f}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FAFAFA] border border-[#E4E4E7] text-[#3F3F46]"
                  >
                    {f}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E4E4E7] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                <Code2 className="w-4 h-4 text-indigo-600" />
                Code / Error Log Scratchpad
              </div>
              <button
                type="button"
                disabled={runningSandbox || !codeSnippet.trim()}
                onClick={async () => {
                  setRunningSandbox(true);
                  try {
                    const res = await api.runSandbox(codeSnippet);
                    setSandboxResult(res);
                  } finally {
                    setRunningSandbox(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111827] text-white text-[11px] font-medium hover:bg-[#27272A] disabled:opacity-40"
              >
                <Play className="w-3 h-3" />
                {runningSandbox ? 'Running...' : 'Run in Sandbox'}
              </button>
            </div>
            <textarea
              rows={10}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              onBlur={() => handleToggle({ codeSnippet })}
              className="w-full p-3 text-xs font-mono bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
            {sandboxResult && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] font-mono space-y-1 ${
                  sandboxResult.ok
                    ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50/60 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex justify-between font-semibold">
                  <span>{sandboxResult.ok ? 'Sandbox OK' : 'Sandbox Error'}</span>
                  <span>{sandboxResult.durationMs}ms</span>
                </div>
                {sandboxResult.logs.map((l, idx) => (
                  <div key={idx}>{l}</div>
                ))}
                {sandboxResult.error ? (
                  <div>Error: {sandboxResult.error}</div>
                ) : (
                  <div>Return: {sandboxResult.returnValue}</div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-[#E4E4E7] p-4 space-y-2">
            <div className="text-xs font-semibold text-[#111827]">Testing & Acceptance Criteria</div>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[#52525B]">
              {mission.acceptanceCriteria.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-[#E4E4E7] p-4 space-y-2">
            <div className="text-xs font-semibold text-[#111827]">
              Deployment & Handover Readiness
            </div>
            <div className="space-y-1.5">
              {[
                { id: 'env', label: 'Secrets & PII redaction env vars verified' },
                { id: 'health', label: 'GET /api/health & timeout fallbacks tested' },
                { id: 'alerts', label: 'Latency & error-rate alerts configured' },
                { id: 'rollback', label: 'Human-review kill-switch / rollback verified' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setDeployChecks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="w-full flex items-center gap-2 text-left text-xs p-1.5 rounded hover:bg-[#FAFAFA]"
                >
                  {deployChecks[item.id] ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-[#D4D4D8] shrink-0" />
                  )}
                  <span className={deployChecks[item.id] ? 'line-through text-[#71717A]' : 'text-[#52525B]'}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* RIGHT: AI Development Partner */}
        <main className="lg:col-span-5 flex flex-col min-h-[520px] lg:min-h-0 bg-white">
          <div className="shrink-0 border-b border-[#E4E4E7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-semibold text-[#111827]">
                  AI Development Partner
                </span>
              </div>
              <div className="flex items-center gap-1 bg-[#F4F4F5] p-0.5 rounded-lg">
                {GUIDANCE_LEVELS.map((lvl) => (
                  <button
                    key={lvl.id}
                    onClick={() => setGuidanceLevel(lvl.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      guidanceLevel === lvl.id
                        ? 'bg-white text-[#111827] shadow-sm'
                        : 'text-[#71717A] hover:text-[#111827]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 6 Mode Pills */}
            <div className="flex flex-wrap gap-1.5">
              {PARTNER_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  title={m.hint}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    mode === m.id
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-[#FAFAFA] text-[#52525B] border-[#E4E4E7] hover:text-[#111827]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAFA]">
            {workspace.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'developer' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'developer'
                      ? 'bg-[#111827] text-white'
                      : 'bg-white border border-[#E4E4E7] text-[#111827]'
                  }`}
                >
                  <div className="text-[10px] opacity-65 mb-1">
                    {msg.sender === 'developer'
                      ? 'You'
                      : `${PARTNER_MODES.find((m) => m.id === msg.mode)?.label} · ${msg.guidanceLevel}`}
                  </div>
                  <p>{msg.content}</p>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="shrink-0 border-t border-[#E4E4E7] p-4 flex items-center gap-2 bg-white"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask your ${PARTNER_MODES.find((m) => m.id === mode)?.label}...`}
              disabled={sending}
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111827] text-white text-sm font-medium hover:bg-[#27272A] disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Thinking...' : 'Ask'}
            </button>
          </form>
        </main>
      </div>
    </div>
  );
};
