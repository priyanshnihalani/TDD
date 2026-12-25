import { describe, expect, it } from 'vitest';
import { aiDevPartnerService } from './ai-dev-partner.service.js';

describe('AIDevPartnerService', () => {
  it('generates mission-specific tasks rather than a fixed generic list', () => {
    const auditorWs = aiDevPartnerService.getOrCreateWorkspace('mission-data-deletion-auditor');
    const supportWs = aiDevPartnerService.getOrCreateWorkspace('mission-customer-support-agent');

    expect(auditorWs.tasks.some((t) => t.title.includes('src/redactor.ts'))).toBe(true);
    expect(supportWs.tasks.some((t) => t.title.includes('src/policies/refundGuard.ts'))).toBe(true);
    expect(auditorWs.tasks.map((t) => t.title)).not.toEqual(supportWs.tasks.map((t) => t.title));
  });

  it('refuses to fabricate local repo execution when no code context is provided', async () => {
    const res = await aiDevPartnerService.sendPartnerMessage({
      missionId: 'mission-data-deletion-auditor',
      content: 'Can you run my tests and check my local files?',
      mode: 'debugging_partner',
      guidanceLevel: 'guided',
    });

    expect(res.partnerMessage.content.toLowerCase()).toContain('cannot directly inspect or execute');
  });

  it('challenges architecture decisions in interview mode', async () => {
    const res = await aiDevPartnerService.sendPartnerMessage({
      missionId: 'mission-customer-support-agent',
      content: 'I want to use a single prompt for everything.',
      mode: 'solution_architect',
      guidanceLevel: 'interview',
    });

    expect(res.partnerMessage.content).toContain('[Interview Challenge]');
    expect(res.partnerMessage.content.toLowerCase()).toContain('deterministic fallback');
  });
});
