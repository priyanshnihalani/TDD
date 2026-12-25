import { describe, expect, it } from 'vitest';
import { presentationLabService } from './presentation-lab.service.js';

describe('PresentationLabService', () => {
  it('provides all 8 core client presentation defense questions', () => {
    expect(presentationLabService.getQuestions().length).toBe(8);
  });

  it('penalizes absolute claims and rewards concrete technical defense', async () => {
    presentationLabService.getOrCreateSession('mission-data-deletion-auditor', true);
    const weak = await presentationLabService.submitAnswer(
      'mission-data-deletion-auditor',
      'It is 100% accurate and will never fail.'
    );
    expect(weak.turn.evaluation.limitationHonesty).toBeLessThan(40);
    expect(weak.turn.emotionAfter).toBe('skeptical');

    presentationLabService.getOrCreateSession('mission-data-deletion-auditor', true);
    const strong = await presentationLabService.submitAnswer(
      'mission-data-deletion-auditor',
      'We chose a hybrid deterministic workflow rather than a fully autonomous agent because compliance checks must be deterministic, while the LLM only summarizes unstructured logs with strict trade-offs on cost and reliability.'
    );
    expect(strong.turn.evaluation.overallScore).toBeGreaterThan(weak.turn.evaluation.overallScore);
    expect(strong.turn.evaluation.technicalAccuracy).toBeGreaterThanOrEqual(75);
  });
});
