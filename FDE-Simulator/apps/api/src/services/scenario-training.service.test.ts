import { describe, expect, it } from 'vitest';
import { scenarioTrainingService } from './scenario-training.service.js';

describe('ScenarioTrainingService', () => {
  it('lists all 10 required client engagement scenarios', () => {
    const scenarios = scenarioTrainingService.listScenarios();
    expect(scenarios.length).toBe(10);
    expect(scenarios.map((s) => s.id)).toContain('scenario-cost-escalation');
    expect(scenarios.map((s) => s.id)).toContain('scenario-angry-prod');
    expect(scenarios.map((s) => s.id)).toContain('scenario-explaining-delays');
    expect(scenarios.map((s) => s.id)).toContain('scenario-product-demo');
  });

  it('evaluates Cost Escalation response and tracks improvement across attempts', async () => {
    const attempt1 = scenarioTrainingService.startAttempt('scenario-cost-escalation');
    const weak = await scenarioTrainingService.submitResponse(
      attempt1.id,
      'Costs just went up, please approve it.'
    );
    expect(weak.attempt.score).toBeLessThan(40);
    expect(weak.developerMessage.feedback?.whatNeedsImprovement.length).toBeGreaterThan(0);

    const attempt2 = scenarioTrainingService.startAttempt('scenario-cost-escalation');
    const strong = await scenarioTrainingService.submitResponse(
      attempt2.id,
      'I understand the sticker shock. Let us separate the original scope from the additional features and offer two options: a Phase 1 MVP with clear ROI and the full build.'
    );
    expect(strong.attempt.attemptNumber).toBe(weak.attempt.attemptNumber + 1);
    expect(strong.attempt.score).toBeGreaterThan(weak.attempt.score);
    expect(strong.attempt.score).toBeGreaterThanOrEqual(85);
    expect(strong.attempt.currentEmotion).toBe('impressed');
  });
});
