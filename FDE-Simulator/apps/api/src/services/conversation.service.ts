import { randomUUID } from 'node:crypto';
import {
  ConversationMessage,
  EngagementSession,
  EngagementStage,
  MeetingNotes,
} from '../types.js';
import { clientPersonaService } from './client-persona.service.js';
import { clientScenarioService } from './client-scenario.service.js';
import { emotionEvaluationService } from './emotion-evaluation.service.js';
import { missionService } from './mission.service.js';
import { storageService } from './storage.service.js';

const DEFAULT_AGENDA = [
  { id: 'agenda-1', label: 'Clarify current workflow & pain points', completed: false },
  { id: 'agenda-2', label: 'Uncover security, privacy & compliance constraints', completed: false },
  { id: 'agenda-3', label: 'Confirm budget, timeline & success metrics', completed: false },
  { id: 'agenda-4', label: 'Align on human-in-the-loop & failure handling', completed: false },
];

export class ConversationService {
  listSessions(): EngagementSession[] {
    return storageService.listSessions();
  }

  getSession(sessionId: string): EngagementSession | undefined {
    return storageService.getSession(sessionId);
  }

  startOrResumeSession(params: {
    missionId: string;
    personaId?: string;
    forceNew?: boolean;
  }): EngagementSession {
    const mission = missionService.getMissionById(params.missionId);
    if (!mission) {
      throw new Error(`Mission not found: ${params.missionId}`);
    }

    if (!params.forceNew) {
      const existing = storageService.getLatestSessionForMission(mission.id);
      if (existing && (!params.personaId || existing.personaId === params.personaId)) {
        return existing;
      }
    }

    const personaId = params.personaId || mission.defaultPersonaId;
    const persona = clientPersonaService.getPersonaById(personaId);
    if (!persona) {
      throw new Error(`Persona not found: ${personaId}`);
    }

    const existingCount = storageService
      .listSessions()
      .filter((s) => s.missionId === mission.id).length;

    const now = new Date().toISOString();
    const sessionId = `sess_${randomUUID().slice(0, 8)}`;

    const openingMessage: ConversationMessage = {
      id: `msg_${randomUUID().slice(0, 8)}`,
      sessionId,
      sender: 'client',
      content: mission.openingClientMessage,
      emotionAfter: persona.defaultEmotion,
      satisfaction: 0,
      createdAt: now,
    };

    const session: EngagementSession = {
      id: sessionId,
      missionId: mission.id,
      personaId: persona.id,
      stage: 'discovery',
      currentEmotion: persona.defaultEmotion,
      satisfactionScore: 0,
      discoveredReqIds: [],
      meetingNotes: {
        businessRequirements: [...mission.businessRequirements],
        technicalConstraints: [...mission.constraints],
        budgetNotes: persona.budget,
        timelineNotes: persona.deadline,
        customNotes: '',
      },
      agendaProgress: DEFAULT_AGENDA.map((item) => ({ ...item })),
      attemptNumber: existingCount + 1,
      messages: [openingMessage],
      createdAt: now,
      updatedAt: now,
    };

    if (mission.status === 'not_started') {
      missionService.updateMissionStatus(mission.id, 'in_progress');
    }

    storageService.saveSession(session);
    return session;
  }

  async sendMessage(sessionId: string, content: string): Promise<{
    session: EngagementSession;
    developerMessage: ConversationMessage;
    clientMessage: ConversationMessage;
  }> {
    const session = storageService.getSession(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const mission = missionService.getMissionById(session.missionId);
    const persona = clientPersonaService.getPersonaById(session.personaId);
    if (!mission || !persona) {
      throw new Error('Session references missing mission or persona');
    }

    const evalResult = emotionEvaluationService.evaluateTurn({
      developerMessage: content,
      session,
      mission,
      persona,
    });

    const now = new Date().toISOString();

    const developerMessage: ConversationMessage = {
      id: `msg_${randomUUID().slice(0, 8)}`,
      sessionId: session.id,
      sender: 'developer',
      content: content.trim(),
      feedback: evalResult.feedback,
      discoveredItems: evalResult.newlyDiscoveredIds,
      createdAt: now,
    };

    // Update discovered requirements before generating reply
    const updatedDiscovered = Array.from(
      new Set([...session.discoveredReqIds, ...evalResult.newlyDiscoveredIds])
    );

    const updatedSession: EngagementSession = {
      ...session,
      currentEmotion: evalResult.nextEmotion,
      satisfactionScore: evalResult.nextSatisfaction,
      discoveredReqIds: updatedDiscovered,
      messages: [...session.messages, developerMessage],
      updatedAt: now,
    };

    // Auto-check relevant agenda items when requirements are discovered
    if (updatedDiscovered.length > 0) {
      updatedSession.agendaProgress = updatedSession.agendaProgress.map((item) => {
        if (item.id === 'agenda-1' && updatedDiscovered.length >= 1) {
          return { ...item, completed: true };
        }
        if (
          item.id === 'agenda-2' &&
          mission.discoverableRequirements.some(
            (r) => r.category === 'security' && updatedDiscovered.includes(r.id)
          )
        ) {
          return { ...item, completed: true };
        }
        if (
          item.id === 'agenda-3' &&
          mission.discoverableRequirements.some(
            (r) =>
              (r.category === 'budget' || r.category === 'success_metric') &&
              updatedDiscovered.includes(r.id)
          )
        ) {
          return { ...item, completed: true };
        }
        if (item.id === 'agenda-4' && evalResult.feedback.whatWorked.some((w) => w.includes('human-in-the-loop'))) {
          return { ...item, completed: true };
        }
        return item;
      });
    }

    const replyText = await clientScenarioService.generateClientReply({
      developerMessage: content,
      session: updatedSession,
      mission,
      persona,
      evalResult,
    });

    const clientMessage: ConversationMessage = {
      id: `msg_${randomUUID().slice(0, 8)}`,
      sessionId: session.id,
      sender: 'client',
      content: replyText,
      emotionAfter: evalResult.nextEmotion,
      satisfaction: evalResult.nextSatisfaction,
      createdAt: new Date().toISOString(),
    };

    updatedSession.messages = [...updatedSession.messages, clientMessage];
    updatedSession.updatedAt = clientMessage.createdAt;

    storageService.saveSession(updatedSession);

    return {
      session: updatedSession,
      developerMessage,
      clientMessage,
    };
  }

  updateSessionMeta(
    sessionId: string,
    updates: {
      stage?: EngagementStage;
      meetingNotes?: Partial<MeetingNotes>;
      toggleAgendaId?: string;
    }
  ): EngagementSession {
    const session = storageService.getSession(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const next: EngagementSession = {
      ...session,
      stage: updates.stage ?? session.stage,
      meetingNotes: updates.meetingNotes
        ? { ...session.meetingNotes, ...updates.meetingNotes }
        : session.meetingNotes,
      agendaProgress: updates.toggleAgendaId
        ? session.agendaProgress.map((item) =>
            item.id === updates.toggleAgendaId ? { ...item, completed: !item.completed } : item
          )
        : session.agendaProgress,
      updatedAt: new Date().toISOString(),
    };

    storageService.saveSession(next);
    return next;
  }
}

export const conversationService = new ConversationService();
