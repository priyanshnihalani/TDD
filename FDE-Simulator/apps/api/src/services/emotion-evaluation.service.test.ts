import { describe, expect, it } from 'vitest';
import { emotionEvaluationService } from './emotion-evaluation.service.js';
import { MISSIONS } from '../data/missions.js';
import { CLIENT_PERSONAS } from '../data/personas.js';
import { EngagementSession } from '../types.js';

function makeSession(missionId: string, personaId: string): EngagementSession {
  return {
    id: 'sess_test',
    missionId,
    personaId,
    stage: 'discovery',
    currentEmotion: 'skeptical',
    satisfactionScore: 55,
    discoveredReqIds: [],
    meetingNotes: {
      businessRequirements: [],
      technicalConstraints: [],
      budgetNotes: '',
      timelineNotes: '',
      customNotes: '',
    },
    agendaProgress: [],
    attemptNumber: 1,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('EmotionEvaluationService', () => {
  const ctoMission = MISSIONS.find((m) => m.id === 'mission-data-deletion-auditor')!;
  const ctoPersona = CLIENT_PERSONAS.find((p) => p.id === 'persona-cto')!;
  const founderMission = MISSIONS.find((m) => m.id === 'mission-customer-support-agent')!;
  const founderPersona = CLIENT_PERSONAS.find((p) => p.id === 'persona-business-owner')!;

  it('does not reward empty politeness', () => {
    const res = emotionEvaluationService.evaluateTurn({
      developerMessage: 'Thank you so much!',
      session: makeSession(ctoMission.id, ctoPersona.id),
      mission: ctoMission,
      persona: ctoPersona,
    });
    expect(res.satisfactionDelta).toBeLessThan(0);
    expect(res.nextEmotion).toBe('confused');
  });

  it('triggers skeptical emotion on unrealistic 100% accuracy claims', () => {
    const res = emotionEvaluationService.evaluateTurn({
      developerMessage: 'Our AI agent is 100% accurate and will never hallucinate.',
      session: makeSession(ctoMission.id, ctoPersona.id),
      mission: ctoMission,
      persona: ctoPersona,
    });
    expect(res.nextEmotion).toBe('skeptical');
    expect(res.satisfactionDelta).toBeLessThan(0);
  });

  it('discovers hidden requirements and improves CTO confidence when addressing PII and deterministic checks', () => {
    const res = emotionEvaluationService.evaluateTurn({
      developerMessage:
        'How do we handle PII redaction before LLM calls, and can we use deterministic SQL checks to verify the 14 services?',
      session: makeSession(ctoMission.id, ctoPersona.id),
      mission: ctoMission,
      persona: ctoPersona,
    });
    expect(res.newlyDiscoveredIds).toContain('req-pii-redaction');
    expect(res.newlyDiscoveredIds).toContain('req-14-services');
    expect(res.newlyDiscoveredIds).toContain('req-deterministic-truth');
    expect(res.addressedCoreConcern).toBe(true);
    expect(res.satisfactionDelta).toBeGreaterThan(10);
  });

  it('triggers confused emotion when drowning a Business Owner in ML jargon without ROI', () => {
    const res = emotionEvaluationService.evaluateTurn({
      developerMessage: 'We will fine-tune with QLoRA and optimize KV cache and softmax attention.',
      session: makeSession(founderMission.id, founderPersona.id),
      mission: founderMission,
      persona: founderPersona,
    });
    expect(res.nextEmotion).toBe('confused');
    expect(res.satisfactionDelta).toBeLessThan(0);
  });
});
