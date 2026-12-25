import { randomUUID } from 'node:crypto';
import { EmotionState, Mission } from '../types.js';
import { missionService } from './mission.service.js';
import { clientPersonaService } from './client-persona.service.js';
import { storageService } from './storage.service.js';
import { llmProviderService } from './llm-provider.service.js';

export interface PresentationQuestion {
  id: string;
  question: string;
  focusArea: string;
  expectedSignals: string[];
  minWordCount: number;
}

export interface PresentationEvaluation {
  clarity: number;
  technicalAccuracy: number;
  businessCommunication: number;
  limitationHonesty: number;
  decisionDefense: number;
  overallScore: number;
  strengths: string[];
  improvements: string[];
}

export interface PresentationTurn {
  id: string;
  questionId: string;
  question: string;
  developerAnswer: string;
  evaluation: PresentationEvaluation;
  clientReaction: string;
  emotionAfter: EmotionState;
  createdAt: string;
}

export interface PresentationSession {
  id: string;
  missionId: string;
  personaId: string;
  currentQuestionIndex: number;
  currentEmotion: EmotionState;
  turns: PresentationTurn[];
  completed: boolean;
  averageScore: number;
  createdAt: string;
  updatedAt: string;
}

const PRESENTATION_QUESTIONS: PresentationQuestion[] = [
  {
    id: 'pq-arch',
    question: 'Why did you choose this architecture over a simpler rule-based script or a fully autonomous agent?',
    focusArea: 'Architecture & Decision Defense',
    expectedSignals: ['deterministic', 'workflow', 'rag', 'hybrid', 'trade-off', 'unstructured', 'reliable', 'cost'],
    minWordCount: 15,
  },
  {
    id: 'pq-json',
    question: 'What happens in production if the LLM returns invalid JSON or unexpected output formatting?',
    focusArea: 'Reliability & Schema Validation',
    expectedSignals: ['schema', 'zod', 'parse', 'retry', 'fallback', 'validate', 'error', 'reject'],
    minWordCount: 12,
  },
  {
    id: 'pq-hallucination',
    question: 'How do you control hallucinations and prove outputs are grounded in real data?',
    focusArea: 'Grounding & Evaluation',
    expectedSignals: ['citation', 'ground', 'eval', 'confidence', 'threshold', 'refuse', 'deterministic', 'verify'],
    minWordCount: 12,
  },
  {
    id: 'pq-api-down',
    question: 'What happens if the external LLM provider or an upstream internal API is unavailable?',
    focusArea: 'Resilience & Fallbacks',
    expectedSignals: ['timeout', 'retry', 'queue', 'circuit', 'fallback', 'human', 'degrade', 'idempotent'],
    minWordCount: 12,
  },
  {
    id: 'pq-privacy',
    question: 'How do you protect customer data and PII across this pipeline?',
    focusArea: 'Security & Data Privacy',
    expectedSignals: ['pii', 'redact', 'mask', 'vpc', 'encrypt', 'permission', 'access', 'audit', 'retention'],
    minWordCount: 12,
  },
  {
    id: 'pq-cost',
    question: 'How much will this cost at 100,000 requests per month, and how can we optimize it?',
    focusArea: 'Unit Economics & Cost',
    expectedSignals: ['token', 'cache', 'model', 'tier', 'budget', 'rupee', '₹', 'dollar', '$', 'batch', 'route'],
    minWordCount: 12,
  },
  {
    id: 'pq-roi',
    question: 'How will you measure business success after we launch this?',
    focusArea: 'Business Value & Metrics',
    expectedSignals: ['hours', 'deflect', 'csat', 'mttr', 'sla', 'roi', 'baseline', 'metric', 'accuracy'],
    minWordCount: 12,
  },
  {
    id: 'pq-mistake',
    question: 'What happens when the system inevitably makes a mistake in front of a user?',
    focusArea: 'Limitations & Human-in-the-Loop',
    expectedSignals: ['human', 'escalat', 'override', 'monitor', 'alert', 'limitation', 'log', 'rollback'],
    minWordCount: 12,
  },
];

export class PresentationLabService {
  private get sessions(): Record<string, PresentationSession> {
    return storageService.getCollection<PresentationSession>('presentations');
  }

  getQuestions(): PresentationQuestion[] {
    return PRESENTATION_QUESTIONS;
  }

  getOrCreateSession(missionId: string, forceNew = false): PresentationSession {
    const mission = missionService.getMissionById(missionId);
    if (!mission) {
      throw new Error(`Mission not found: ${missionId}`);
    }

    if (!forceNew && this.sessions[mission.id]) {
      return this.sessions[mission.id];
    }

    const persona = clientPersonaService.getPersonaById(mission.defaultPersonaId)!;
    const now = new Date().toISOString();

    const session: PresentationSession = {
      id: `pres_${randomUUID().slice(0, 8)}`,
      missionId: mission.id,
      personaId: persona.id,
      currentQuestionIndex: 0,
      currentEmotion: 'skeptical',
      turns: [],
      completed: false,
      averageScore: 0,
      createdAt: now,
      updatedAt: now,
    };

    storageService.setCollectionItem('presentations', mission.id, session);
    return session;
  }

  async submitAnswer(missionId: string, answer: string): Promise<{
    session: PresentationSession;
    turn: PresentationTurn;
  }> {
    const session = this.getOrCreateSession(missionId);
    const mission = missionService.getMissionById(missionId)!;
    const persona = clientPersonaService.getPersonaById(session.personaId)!;
    const q = PRESENTATION_QUESTIONS[session.currentQuestionIndex];
    if (!q) {
      throw new Error('Presentation Q&A is already completed');
    }

    const evaluation = this.evaluateAnswer(answer, q, mission);
    const emotionAfter: EmotionState =
      evaluation.overallScore >= 82
        ? 'impressed'
        : evaluation.overallScore >= 68
        ? 'confident'
        : evaluation.overallScore >= 50
        ? 'concerned'
        : 'skeptical';

    let clientReaction =
      evaluation.overallScore >= 75
        ? `Strong defense on ${q.focusArea.toLowerCase()}. That gives me confidence in your engineering judgment.`
        : evaluation.improvements[0] ||
          `You need a more concrete engineering answer for ${q.focusArea.toLowerCase()}.`;

    if (llmProviderService.isConfigured()) {
      const llmReaction = await llmProviderService.generateText([
        {
          role: 'system',
          content: `${persona.systemInstructions}\nYou just asked: "${q.question}". React in 1-2 sentences based on the engineer's defense.`,
        },
        { role: 'user', content: answer },
      ]);
      if (llmReaction) clientReaction = llmReaction;
    }

    const turn: PresentationTurn = {
      id: `pturn_${randomUUID().slice(0, 8)}`,
      questionId: q.id,
      question: q.question,
      developerAnswer: answer.trim(),
      evaluation,
      clientReaction,
      emotionAfter,
      createdAt: new Date().toISOString(),
    };

    session.turns = [...session.turns, turn];
    session.currentEmotion = emotionAfter;
    session.currentQuestionIndex = Math.min(
      PRESENTATION_QUESTIONS.length,
      session.currentQuestionIndex + 1
    );
    session.completed = session.currentQuestionIndex >= PRESENTATION_QUESTIONS.length;
    session.averageScore = Math.round(
      session.turns.reduce((sum, t) => sum + t.evaluation.overallScore, 0) / session.turns.length
    );
    session.updatedAt = turn.createdAt;
    storageService.setCollectionItem('presentations', mission.id, session);

    return { session, turn };
  }

  private evaluateAnswer(
    answer: string,
    q: PresentationQuestion,
    mission: Mission
  ): PresentationEvaluation {
    const text = answer.trim();
    const lower = text.toLowerCase();
    const words = text.split(/\s+/).length;

    const matchedSignals = q.expectedSignals.filter((sig) => lower.includes(sig));
    const signalRatio = matchedSignals.length / Math.min(4, q.expectedSignals.length);

    // Penalize overconfident absolute claims; reward acknowledging limitations
    const hasAbsoluteClaim = /100%|never fail|zero risk|impossible to fail/i.test(text);
    const acknowledgesLimits = /limitation|trade-off|cannot|fallback|human|uncertain|edge case/i.test(text);

    const clarity = words >= q.minWordCount ? Math.min(95, 55 + Math.min(40, words)) : 35;
    const technicalAccuracy = Math.min(100, Math.round(35 + signalRatio * 65));
    const businessCommunication =
      /cost|save|user|customer|sla|risk|impact|business|team/i.test(text) ? 84 : 58;
    const limitationHonesty = hasAbsoluteClaim ? 25 : acknowledgesLimits ? 88 : 55;
    const decisionDefense = Math.min(100, Math.round((technicalAccuracy + clarity) / 2));

    const overallScore = Math.max(
      20,
      Math.min(
        100,
        Math.round(
          clarity * 0.15 +
            technicalAccuracy * 0.3 +
            businessCommunication * 0.2 +
            limitationHonesty * 0.15 +
            decisionDefense * 0.2
        )
      )
    );

    const strengths: string[] = [];
    const improvements: string[] = [];

    if (matchedSignals.length >= 2) {
      strengths.push(`Covered key technical mechanisms (${matchedSignals.slice(0, 3).join(', ')}).`);
    }
    if (acknowledgesLimits && !hasAbsoluteClaim) {
      strengths.push('Honest about system limitations and fallback boundaries.');
    }
    if (businessCommunication >= 80) {
      strengths.push('Connected technical design to customer/business impact.');
    }

    if (matchedSignals.length < 2) {
      improvements.push(
        `Be more specific for ${mission.title}: mention concrete controls such as ${q.expectedSignals.slice(0, 3).join(', ')}.`
      );
    }
    if (hasAbsoluteClaim) {
      improvements.push('Avoid absolute guarantees ("100%" / "never fail"); explain how failures are caught.');
    }
    if (words < q.minWordCount) {
      improvements.push('Provide a more complete explanation—state the mechanism, trade-off, and fallback.');
    }

    return {
      clarity,
      technicalAccuracy,
      businessCommunication,
      limitationHonesty,
      decisionDefense,
      overallScore,
      strengths: strengths.length > 0 ? strengths : ['Attempted to address the stakeholder question.'],
      improvements,
    };
  }
}

export const presentationLabService = new PresentationLabService();
