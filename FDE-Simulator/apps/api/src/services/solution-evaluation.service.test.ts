import { describe, expect, it } from 'vitest';
import { solutionEvaluationService } from './solution-evaluation.service.js';

describe('SolutionEvaluationService', () => {
  it('never marks a mission Ready for Client Delivery without real passing test execution evidence', () => {
    const report = solutionEvaluationService.evaluateMission({
      missionId: 'mission-data-deletion-auditor',
      testOutput: '',
      learningReflection: 'We used deterministic SQL checks and PII redaction.',
    });

    expect(report.testEvidence.verifiedPassing).toBe(false);
    expect(report.readinessTier).toBe('Incomplete Evidence');
  });

  it('rejects test output with failures or skipped assertions', () => {
    const report = solutionEvaluationService.evaluateMission({
      missionId: 'mission-data-deletion-auditor',
      testOutput: 'Tests: 3 passed, 1 failed',
      learningReflection: 'We used deterministic SQL checks and PII redaction.',
    });

    expect(report.testEvidence.verifiedPassing).toBe(false);
    expect(report.testEvidence.failedCount).toBe(1);
  });

  it('produces weighted 5-pillar score when real passing test output is provided', () => {
    const report = solutionEvaluationService.evaluateMission({
      missionId: 'mission-customer-support-agent',
      testOutput: 'Test Files 2 passed (2)\nTests 8 passed (8)',
      learningReflection:
        'We separated deterministic refund guardrails from LLM intent classification because refunds over 1500 require human fallback and strict edge case testing.',
    });

    expect(report.testEvidence.verifiedPassing).toBe(true);
    expect(report.testEvidence.passedCount).toBe(8);
    expect(report.weights.aiEngineering.weight).toBe(25);
    expect(report.weights.businessUnderstanding.weight).toBe(15);
    expect(report.overallScore).toBeGreaterThanOrEqual(55);
  });
});
