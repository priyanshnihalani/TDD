import {
  ClientPersona,
  ClientScenario,
  DashboardSummary,
  EngagementSession,
  EngagementStage,
  MeetingNotes,
  Mission,
  ScenarioAttempt,
  ScenarioAttemptMessage,
  BuildWorkspaceState,
  DevPartnerMode,
  GuidanceLevel,
  PartnerMessage,
  PresentationQuestion,
  PresentationSession,
  PresentationTurn,
  FDEEvaluationReport,
  SandboxRunResult,
  LLMRuntimeStatus,
  ProgressionState,
} from '../types';

const BASE_URL = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () =>
    request<{ ok: boolean; llmConfigured: boolean; llmStatus?: LLMRuntimeStatus }>('/health'),
  getDashboard: () => request<DashboardSummary>('/dashboard'),
  resetProgress: () => request<DashboardSummary>('/progress/reset', { method: 'POST' }),
  getProgression: () => request<ProgressionState>('/progression'),
  setUnlockAll: (enabled: boolean) =>
    request<ProgressionState>('/progression/unlock-all', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),
  getMissions: () => request<Mission[]>('/missions'),
  getMission: (id: string) => request<Mission>(`/missions/${id}`),
  updateMissionStatus: (id: string, status: Mission['status']) =>
    request<Mission>(`/missions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getPersonas: () => request<ClientPersona[]>('/personas'),
  startSession: (missionId: string, personaId?: string, forceNew?: boolean) =>
    request<EngagementSession>('/sessions', {
      method: 'POST',
      body: JSON.stringify({ missionId, personaId, forceNew }),
    }),
  getSession: (sessionId: string) => request<EngagementSession>(`/sessions/${sessionId}`),
  sendMessage: (sessionId: string, content: string) =>
    request<{
      session: EngagementSession;
      developerMessage: EngagementSession['messages'][number];
      clientMessage: EngagementSession['messages'][number];
    }>(`/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  updateSession: (
    sessionId: string,
    payload: {
      stage?: EngagementStage;
      toggleAgendaId?: string;
      meetingNotes?: Partial<MeetingNotes>;
    }
  ) =>
    request<EngagementSession>(`/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getScenarios: () => request<ClientScenario[]>('/scenarios'),
  getScenarioDetail: (id: string) =>
    request<{ scenario: ClientScenario; attempts: ScenarioAttempt[] }>(`/scenarios/${id}`),
  startScenarioAttempt: (id: string) =>
    request<ScenarioAttempt>(`/scenarios/${id}/attempts`, { method: 'POST' }),
  sendScenarioMessage: (attemptId: string, content: string) =>
    request<{
      attempt: ScenarioAttempt;
      developerMessage: ScenarioAttemptMessage;
      clientMessage: ScenarioAttemptMessage;
    }>(`/scenarios/attempts/${attemptId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  getWorkspace: (missionId: string) =>
    request<BuildWorkspaceState>(`/missions/${missionId}/workspace`),
  updateWorkspace: (
    missionId: string,
    payload: {
      toggleTaskId?: string;
      toggleReqIndex?: number;
      toggleDeliverableIndex?: number;
      codeSnippet?: string;
    }
  ) =>
    request<BuildWorkspaceState>(`/missions/${missionId}/workspace`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  sendPartnerMessage: (
    missionId: string,
    payload: {
      content: string;
      mode: DevPartnerMode;
      guidanceLevel: GuidanceLevel;
      codeContext?: string;
    }
  ) =>
    request<{
      workspace: BuildWorkspaceState;
      developerMessage: PartnerMessage;
      partnerMessage: PartnerMessage;
    }>(`/missions/${missionId}/workspace/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPresentation: (missionId: string, forceNew = false) =>
    request<{ session: PresentationSession; questions: PresentationQuestion[] }>(
      `/missions/${missionId}/presentation${forceNew ? '?forceNew=true' : ''}`
    ),
  submitPresentationAnswer: (missionId: string, content: string) =>
    request<{ session: PresentationSession; turn: PresentationTurn }>(
      `/missions/${missionId}/presentation/answer`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),
  getEvaluations: (missionId: string) =>
    request<FDEEvaluationReport[]>(`/missions/${missionId}/evaluate`),
  submitEvaluation: (missionId: string, payload: { testOutput: string; learningReflection: string }) =>
    request<FDEEvaluationReport>(`/missions/${missionId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateMission: (payload: {
    title: string;
    category: string;
    difficulty: Mission['difficulty'];
    businessProblem: string;
    personaId: string;
  }) =>
    request<{
      mission: Mission;
      validationResult: { validated: boolean; testsRun: number; testsPassed: number; output: string };
    }>('/missions/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runSandbox: (code: string) =>
    request<SandboxRunResult>('/sandbox/run', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  listGitHubRepos: (username?: string) =>
    request<{
      username: string;
      repos: Array<{
        name: string;
        fullName: string;
        description: string;
        language: string | null;
        htmlUrl: string;
      }>;
    }>(`/github/repos${username ? `?username=${encodeURIComponent(username)}` : ''}`),
  listGitHubContents: (owner: string, repo: string, path = '') =>
    request<Array<{ name: string; path: string; type: 'file' | 'dir'; size: number }>>(
      `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents?path=${encodeURIComponent(path)}`
    ),
  getGitHubFile: (owner: string, repo: string, path: string) =>
    request<{ path: string; content: string }>(
      `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/file?path=${encodeURIComponent(path)}`
    ),
  transcribeVoice: (audioBase64: string, mimeType: string) =>
    request<{ text: string }>('/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType }),
    }),
};
