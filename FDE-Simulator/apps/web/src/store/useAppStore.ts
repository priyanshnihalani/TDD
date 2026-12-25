import { create } from 'zustand';
import { api } from '../api/client';
import {
  ClientPersona,
  DashboardSummary,
  EngagementSession,
  LLMRuntimeStatus,
  Mission,
  ProgressionState,
} from '../types';

interface AppState {
  dashboard: DashboardSummary | null;
  missions: Mission[];
  personas: ClientPersona[];
  activeSession: EngagementSession | null;
  llmStatus: LLMRuntimeStatus | null;
  progression: ProgressionState | null;
  loading: boolean;
  sending: boolean;
  error: string | null;
  fetchInitialData: () => Promise<void>;
  fetchDashboard: () => Promise<void>;
  refreshHealth: () => Promise<void>;
  toggleUnlockAll: (enabled: boolean) => Promise<void>;
  startOrResumeMeeting: (missionId: string, personaId?: string, forceNew?: boolean) => Promise<EngagementSession>;
  sendMeetingMessage: (sessionId: string, content: string) => Promise<void>;
  updateActiveSession: (
    sessionId: string,
    payload: Parameters<typeof api.updateSession>[1]
  ) => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  dashboard: null,
  missions: [],
  personas: [],
  activeSession: null,
  llmStatus: null,
  progression: null,
  loading: false,
  sending: false,
  error: null,

  fetchInitialData: async () => {
    set({ loading: true, error: null });
    try {
      const [dashboard, missions, personas, progression] = await Promise.all([
        api.getDashboard(),
        api.getMissions(),
        api.getPersonas(),
        api.getProgression(),
      ]);
      set({ dashboard, missions, personas, progression, loading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load simulator data',
        loading: false,
      });
    }
  },

  fetchDashboard: async () => {
    try {
      const dashboard = await api.getDashboard();
      set({ dashboard });
    } catch {
      // Non-blocking refresh
    }
  },

  refreshHealth: async () => {
    try {
      const health = await api.getHealth();
      set({ llmStatus: health.llmStatus ?? null });
    } catch {
      // Non-blocking
    }
  },

  toggleUnlockAll: async (enabled: boolean) => {
    const progression = await api.setUnlockAll(enabled);
    set({ progression });
  },

  startOrResumeMeeting: async (missionId, personaId, forceNew) => {
    set({ loading: true, error: null });
    try {
      const session = await api.startSession(missionId, personaId, forceNew);
      set({ activeSession: session, loading: false });
      return session;
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Could not start meeting',
        loading: false,
      });
      throw err;
    }
  },

  sendMeetingMessage: async (sessionId, content) => {
    set({ sending: true, error: null });
    try {
      const res = await api.sendMessage(sessionId, content);
      const health = await api.getHealth().catch(() => null);
      set({
        activeSession: res.session,
        llmStatus: health?.llmStatus ?? null,
        sending: false,
      });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to send message',
        sending: false,
      });
    }
  },

  updateActiveSession: async (sessionId, payload) => {
    try {
      const updated = await api.updateSession(sessionId, payload);
      set({ activeSession: updated });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update session' });
    }
  },
}));
