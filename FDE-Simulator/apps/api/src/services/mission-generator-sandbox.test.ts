import { describe, expect, it } from 'vitest';
import { missionGeneratorService } from './mission-generator.service.js';
import { sandboxRunnerService } from './sandbox-runner.service.js';

describe('MissionGeneratorService & SandboxRunnerService', () => {
  it('generates and validates a mission against hidden reference tests', () => {
    const bundle = missionGeneratorService.generateAndValidateMission({
      title: 'AI Claims Triage Assistant',
      category: 'AI Workflow Automation',
      difficulty: 'Intermediate',
      businessProblem: 'Insurance adjusters spend 20 minutes triaging each claim email.',
      personaId: 'persona-ops-manager',
    });

    expect(bundle.validationResult.validated).toBe(true);
    expect(bundle.validationResult.testsPassed).toBe(3);
    expect(missionGeneratorService.getGeneratedMissionById(bundle.mission.id)?.title).toBe(
      'AI Claims Triage Assistant'
    );
  });

  it('executes valid JS in sandbox and isolates process/timeout', () => {
    const okRun = sandboxRunnerService.runJavaScript(
      'const x = 2 + 3; console.log("sum=", x); x * 2;'
    );
    expect(okRun.ok).toBe(true);
    expect(okRun.logs[0]).toContain('sum= 5');
    expect(okRun.returnValue).toBe('10');

    const blockedRun = sandboxRunnerService.runJavaScript('process.exit(1);');
    expect(blockedRun.ok).toBe(false);
    expect(blockedRun.error).toBeDefined();
  });
});
