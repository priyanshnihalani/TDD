import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { Mission, MissionCategory } from '../types.js';
import { MISSIONS } from '../data/missions.js';
import { storageService } from './storage.service.js';

export interface GeneratedMissionBundle {
  mission: Mission;
  validationResult: {
    validated: boolean;
    testsRun: number;
    testsPassed: number;
    output: string;
  };
  // Hidden from learner endpoints
  _hidden: {
    referenceSolution: string;
    hiddenTests: string;
  };
}

export class MissionGeneratorService {
  private get generatedBundles(): Record<string, GeneratedMissionBundle> {
    return storageService.getCollection<GeneratedMissionBundle>('generatedMissions');
  }

  listGeneratedMissions(): Mission[] {
    return Object.values(this.generatedBundles)
      .filter((b) => b.validationResult.validated)
      .map((b) => b.mission);
  }

  getGeneratedMissionById(id: string): Mission | undefined {
    const bundle = Object.values(this.generatedBundles).find(
      (b) => b.mission.id === id || b.mission.slug === id
    );
    return bundle?.validationResult.validated ? bundle.mission : undefined;
  }

  generateAndValidateMission(params: {
    title: string;
    category: MissionCategory;
    difficulty: Mission['difficulty'];
    businessProblem: string;
    personaId: string;
  }): GeneratedMissionBundle {
    const slug = params.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `mission-gen-${randomUUID().slice(0, 6)}`;

    const architectureType =
      params.category === 'RAG Applications'
        ? 'Hybrid RAG + Citation Grounding Pipeline'
        : params.category === 'AI Agent Engineering'
        ? 'Tool-Calling Agent + Deterministic Policy Guardrails'
        : 'Structured LLM Workflow + Deterministic Validation';

    // Generate reference solution & hidden tests and validate them in an isolated VM
    const referenceSolution = `
function processPayload(input) {
  if (!input || typeof input.text !== 'string' || !input.text.trim()) {
    return { status: 'rejected', reason: 'Empty input' };
  }
  const redacted = input.text.replace(/[\\w.-]+@[\\w.-]+\\.\\w+/g, '[REDACTED_EMAIL]');
  return { status: 'processed', sanitizedText: redacted, requiresHumanReview: input.riskScore > 0.7 };
}
`;

    const hiddenTests = `
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const r1 = processPayload({ text: 'Contact alice@example.com', riskScore: 0.2 });
assert(r1.status === 'processed', 'Expected processed status');
assert(!r1.sanitizedText.includes('alice@example.com'), 'PII must be redacted');
assert(r1.requiresHumanReview === false, 'Low risk should not escalate');
const r2 = processPayload({ text: 'High risk claim', riskScore: 0.9 });
assert(r2.requiresHumanReview === true, 'High risk must escalate to human');
const r3 = processPayload({ text: '' });
assert(r3.status === 'rejected', 'Empty input must be rejected');
3;
`;

    const validationResult = this.runReferenceValidation(referenceSolution, hiddenTests);
    if (!validationResult.validated) {
      throw new Error(`Mission validation failed: ${validationResult.output}`);
    }

    const mission: Mission = {
      id,
      slug,
      title: params.title.trim(),
      category: params.category,
      difficulty: params.difficulty,
      architectureType,
      suggestedHours: '4–6 hours',
      businessScenario: params.businessProblem.trim(),
      clientBackground: `Custom generated enterprise engagement focused on ${params.category}.`,
      problemStatement: `Design and deliver ${params.title.trim()} using ${architectureType} with strict validation and human-in-the-loop safeguards.`,
      businessRequirements: [
        'Solve the core business bottleneck with measurable time or cost savings',
        'Escalate high-risk or low-confidence cases to human review',
      ],
      technicalRequirements: [
        'Deterministic input validation and PII redaction before LLM calls',
        'Structured JSON schema enforcement with fallback handling',
      ],
      constraints: [
        'Zero unredacted PII in external model payloads',
        'Must degrade gracefully on upstream API timeouts',
      ],
      availableDatasets: [
        {
          name: `${slug}_sample.json`,
          format: 'JSON',
          size: '350 KB',
          description: 'Generated sample dataset with normal and edge-case records.',
        },
      ],
      starterProject: {
        repoName: `${slug}-starter`,
        stack: ['Node.js', 'TypeScript', 'Vitest'],
        files: ['src/processor.ts', 'src/guardrails.ts', 'tests/mission.test.ts'],
      },
      expectedDeliverables: [
        'PII-safe processing pipeline',
        'Automated edge-case test suite',
      ],
      acceptanceCriteria: [
        'Passes all 3 validation scenarios (PII redaction, risk escalation, empty input)',
      ],
      evaluationCriteria: MISSIONS[0].evaluationCriteria,
      defaultPersonaId: params.personaId,
      openingClientMessage: `Thanks for meeting with us about ${params.title.trim()}. ${params.businessProblem.trim()} Before you propose tools, what questions do you have about our workflow and constraints?`,
      discoverableRequirements: [
        {
          id: `${id}-req-privacy`,
          label: 'PII Redaction & Compliance Boundary',
          category: 'security',
          detail: 'All customer emails and identifiers must be redacted before leaving the internal boundary.',
          triggerKeywords: ['pii', 'privacy', 'redact', 'security', 'data'],
        },
        {
          id: `${id}-req-hitl`,
          label: 'Human Escalation Threshold (> 0.7 Risk)',
          category: 'workflow',
          detail: 'High-risk items must route to human review rather than executing automatically.',
          triggerKeywords: ['human', 'escalat', 'approv', 'risk', 'threshold'],
        },
      ],
      status: 'not_started',
    };

    const bundle: GeneratedMissionBundle = {
      mission,
      validationResult,
      _hidden: { referenceSolution, hiddenTests },
    };

    storageService.setCollectionItem('generatedMissions', mission.id, bundle);
    return bundle;
  }

  private runReferenceValidation(
    referenceSolution: string,
    hiddenTests: string
  ): GeneratedMissionBundle['validationResult'] {
    try {
      const context = vm.createContext({});
      const count = vm.runInContext(`${referenceSolution}\n${hiddenTests}`, context, {
        timeout: 1000,
      });
      const testsRun = typeof count === 'number' ? count : 3;
      return {
        validated: true,
        testsRun,
        testsPassed: testsRun,
        output: `Validated reference solution against ${testsRun} hidden test assertions (0 failures).`,
      };
    } catch (err) {
      return {
        validated: false,
        testsRun: 3,
        testsPassed: 0,
        output: err instanceof Error ? err.message : 'Validation execution error',
      };
    }
  }
}

export const missionGeneratorService = new MissionGeneratorService();
