import { randomUUID } from 'node:crypto';
import { CLIENT_SCENARIOS, ClientScenario } from '../data/scenarios.js';
import { ClientPersona, EmotionState, MessageFeedback } from '../types.js';
import { clientPersonaService } from './client-persona.service.js';
import { llmProviderService } from './llm-provider.service.js';
import { storageService } from './storage.service.js';

export interface ScenarioAttemptMessage {
  id: string;
  sender: 'developer' | 'client';
  content: string;
  emotionAfter?: EmotionState;
  scoreAfter?: number;
  feedback?: MessageFeedback;
  matchedCriteria?: string[];
  createdAt: string;
}

export interface ScenarioAttempt {
  id: string;
  scenarioId: string;
  attemptNumber: number;
  currentEmotion: EmotionState;
  score: number;
  matchedRubricIds: string[];
  messages: ScenarioAttemptMessage[];
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export class ScenarioTrainingService {
  private get attempts(): Record<string, ScenarioAttempt> {
    return storageService.getCollection<ScenarioAttempt>('scenarioAttempts');
  }

  listScenarios(): ClientScenario[] {
    return CLIENT_SCENARIOS;
  }

  getScenario(id: string): ClientScenario | undefined {
    return CLIENT_SCENARIOS.find((s) => s.id === id);
  }

  listAttemptsForScenario(scenarioId: string): ScenarioAttempt[] {
    return Object.values(this.attempts)
      .filter((a) => a.scenarioId === scenarioId)
      .sort((a, b) => b.attemptNumber - a.attemptNumber);
  }

  getAttempt(attemptId: string): ScenarioAttempt | undefined {
    return this.attempts[attemptId];
  }

  startAttempt(scenarioId: string): ScenarioAttempt {
    const scenario = this.getScenario(scenarioId);
    if (!scenario) {
      throw new Error(`Scenario not found: ${scenarioId}`);
    }

    const existing = this.listAttemptsForScenario(scenarioId);
    const attemptNumber = existing.length + 1;
    const now = new Date().toISOString();
    const id = `att_${randomUUID().slice(0, 8)}`;

    const attempt: ScenarioAttempt = {
      id,
      scenarioId,
      attemptNumber,
      currentEmotion: scenario.initialEmotion,
      score: scenario.initialSatisfaction,
      matchedRubricIds: [],
      completed: false,
      messages: [
        {
          id: `smsg_${randomUUID().slice(0, 8)}`,
          sender: 'client',
          content: scenario.openingPrompt,
          emotionAfter: scenario.initialEmotion,
          scoreAfter: scenario.initialSatisfaction,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.attempts[id] = attempt;
    storageService.setCollectionItem('scenarioAttempts', id, attempt);
    return attempt;
  }

  async submitResponse(attemptId: string, developerText: string): Promise<{
    attempt: ScenarioAttempt;
    developerMessage: ScenarioAttemptMessage;
    clientMessage: ScenarioAttemptMessage;
  }> {
    const attempt = this.attempts[attemptId];
    if (!attempt) {
      throw new Error(`Attempt not found: ${attemptId}`);
    }

    const scenario = this.getScenario(attempt.scenarioId);
    if (!scenario) {
      throw new Error(`Scenario not found: ${attempt.scenarioId}`);
    }
    const persona = clientPersonaService.getPersonaById(scenario.personaId)!;

    const lower = developerText.toLowerCase();
    const newlyMatched: string[] = [];
    const whatWorked: string[] = [];
    const whatNeedsImprovement: string[] = [];

    for (const check of scenario.rubricChecks) {
      const hit = check.keywords.some((kw) => lower.includes(kw));
      if (hit) {
        whatWorked.push(check.label);
        if (!attempt.matchedRubricIds.includes(check.id)) {
          newlyMatched.push(check.id);
        }
      } else if (!attempt.matchedRubricIds.includes(check.id)) {
        whatNeedsImprovement.push(check.missingHint);
      }
    }

    const allMatched = Array.from(new Set([...attempt.matchedRubricIds, ...newlyMatched]));
    const totalWeight = scenario.rubricChecks.reduce((s, c) => s + c.weight, 0) || 100;
    const earnedWeight = scenario.rubricChecks
      .filter((c) => allMatched.includes(c.id))
      .reduce((s, c) => s + c.weight, 0);

    const rubricScore = Math.round((earnedWeight / totalWeight) * 100);
    const wordCount = developerText.trim().split(/\s+/).length;
    const penalty = wordCount < 6 ? -10 : 0;
    const nextScore = Math.max(15, Math.min(100, Math.round(rubricScore * 0.75 + 25 + penalty)));
    const scoreDelta = nextScore - attempt.score;

    const nextEmotion = this.computeEmotion(scenario, attempt.currentEmotion, nextScore, newlyMatched.length);

    const feedback: MessageFeedback = {
      whatWorked:
        whatWorked.length > 0
          ? whatWorked
          : ['Maintained professional tone, but missed key scenario rubric points.'],
      whatNeedsImprovement: whatNeedsImprovement.slice(0, 3),
      suggestedImprovement: scenario.suggestedResponseExample,
      scoreDelta,
    };

    const now = new Date().toISOString();
    const developerMessage: ScenarioAttemptMessage = {
      id: `smsg_${randomUUID().slice(0, 8)}`,
      sender: 'developer',
      content: developerText.trim(),
      feedback,
      matchedCriteria: newlyMatched,
      createdAt: now,
    };

    const replyContent = await this.generateReply({
      scenario,
      persona,
      developerText,
      nextEmotion,
      nextScore,
      allMatched,
      whatNeedsImprovement,
    });

    const clientMessage: ScenarioAttemptMessage = {
      id: `smsg_${randomUUID().slice(0, 8)}`,
      sender: 'client',
      content: replyContent,
      emotionAfter: nextEmotion,
      scoreAfter: nextScore,
      createdAt: new Date().toISOString(),
    };

    attempt.matchedRubricIds = allMatched;
    attempt.score = nextScore;
    attempt.currentEmotion = nextEmotion;
    attempt.completed = allMatched.length >= Math.max(2, scenario.rubricChecks.length - 1);
    attempt.messages = [...attempt.messages, developerMessage, clientMessage];
    attempt.updatedAt = clientMessage.createdAt;
    storageService.setCollectionItem('scenarioAttempts', attempt.id, attempt);

    return { attempt, developerMessage, clientMessage };
  }

  private computeEmotion(
    scenario: ClientScenario,
    prev: EmotionState,
    score: number,
    newlyMatchedCount: number
  ): EmotionState {
    if (score >= 85) return 'impressed';
    if (score >= 72) return prev === 'angry' || prev === 'frustrated' ? 'relieved' : 'happy';
    if (score >= 58 && newlyMatchedCount > 0) return 'confident';
    if (newlyMatchedCount === 0 && score < 50) {
      return scenario.initialEmotion === 'angry' ? 'angry' : 'frustrated';
    }
    return prev;
  }

  private async generateReply(params: {
    scenario: ClientScenario;
    persona: ClientPersona;
    developerText: string;
    nextEmotion: EmotionState;
    nextScore: number;
    allMatched: string[];
    whatNeedsImprovement: string[];
  }): Promise<string> {
    const { scenario, persona, developerText, nextEmotion, nextScore, allMatched, whatNeedsImprovement } =
      params;

    if (llmProviderService.isConfigured()) {
      const llm = await llmProviderService.generateText([
        {
          role: 'system',
          content: `You are ${persona.name} (${persona.designation}). Scenario: ${scenario.title}. Emotion: ${nextEmotion}. Respond in 2-3 realistic sentences.`,
        },
        { role: 'user', content: developerText },
      ]);
      if (llm) return llm;
    }

    if (allMatched.length === scenario.rubricChecks.length || nextScore >= 85) {
      return `That is a clear, structured response. You addressed my core concerns and gave me concrete next steps. Let’s move forward with this plan.`;
    }
    if (whatNeedsImprovement.length > 0) {
      return `I hear part of what you're saying, but something is still missing: ${whatNeedsImprovement[0]} Can you address that directly?`;
    }
    return `Okay, that helps clarify things. What is your immediate next step?`;
  }
}

export const scenarioTrainingService = new ScenarioTrainingService();
