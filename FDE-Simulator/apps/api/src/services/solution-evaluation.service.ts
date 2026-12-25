import { randomUUID } from 'node:crypto';
import { missionService } from './mission.service.js';
import { storageService } from './storage.service.js';
import { aiDevPartnerService } from './ai-dev-partner.service.js';
import { presentationLabService } from './presentation-lab.service.js';

export interface TestEvidenceSummary {
  provided: boolean;
  verifiedPassing: boolean;
  passedCount: number;
  failedCount: number;
  summary: string;
}

export interface FDEEvaluationReport {
  id: string;
  missionId: string;
  overallScore: number;
  readinessTier: 'Ready for Client Delivery' | 'Needs Refinement' | 'Incomplete Evidence';
  weights: {
    aiEngineering: { weight: 25; score: number };
    problemSolving: { weight: 20; score: number };
    clientCommunication: { weight: 20; score: number };
    solutionDelivery: { weight: 20; score: number };
    businessUnderstanding: { weight: 15; score: number };
  };
  testEvidence: TestEvidenceSummary;
  learningReflection: string;
  strengths: string[];
  gaps: string[];
  createdAt: string;
}

export class SolutionEvaluationService {
  private get evaluations(): Record<string, FDEEvaluationReport[]> {
    return storageService.getCollection<FDEEvaluationReport[]>('evaluations');
  }

  listEvaluationsForMission(missionId: string): FDEEvaluationReport[] {
    return this.evaluations[missionId] || [];
  }

  listAllEvaluations(): FDEEvaluationReport[] {
    return Object.values(this.evaluations)
      .flat()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  evaluateMission(params: {
    missionId: string;
    testOutput: string;
    learningReflection: string;
  }): FDEEvaluationReport {
    const mission = missionService.getMissionById(params.missionId);
    if (!mission) {
      throw new Error(`Mission not found: ${params.missionId}`);
    }

    const testEvidence = this.parseTestEvidence(params.testOutput);
    const session = storageService.getLatestSessionForMission(mission.id);
    const workspace = aiDevPartnerService.getOrCreateWorkspace(mission.id);
    const presentation = presentationLabService.getOrCreateSession(mission.id);

    // 1. Discovery & Communication signals
    const totalDiscoverable = mission.discoverableRequirements.length || 1;
    const discoveryRatio = session ? session.discoveredReqIds.length / totalDiscoverable : 0;
    const clientSatisfaction = session ? session.satisfactionScore : 50;
    const presAvg = presentation.turns.length > 0 ? presentation.averageScore : 50;

    // 2. Build & Delivery signals
    const taskRatio =
      workspace.tasks.filter((t) => t.completed).length / Math.max(1, workspace.tasks.length);
    const deliverableRatio =
      workspace.checkedDeliverableIndices.length / Math.max(1, mission.expectedDeliverables.length);

    // 3. Learning reflection check
    const reflectionWords = params.learningReflection.trim().split(/\s+/).length;
    const reflectionScore =
      reflectionWords >= 15 &&
      /because|trade-off|edge case|deterministic|fallback|test|bug|fix/i.test(params.learningReflection)
        ? 88
        : reflectionWords >= 8
        ? 65
        : 35;

    // 4. Weighted 5-pillar scores (never claim technical pass without real test evidence)
    const testBonus = testEvidence.verifiedPassing ? 45 : testEvidence.provided ? 15 : 0;
    const aiEngineering = Math.min(
      100,
      Math.round(35 + testBonus * 0.6 + presAvg * 0.35)
    );
    const problemSolving = Math.min(
      100,
      Math.round(30 + discoveryRatio * 35 + reflectionScore * 0.35)
    );
    const clientCommunication = Math.min(
      100,
      Math.round(clientSatisfaction * 0.55 + presAvg * 0.45)
    );
    const solutionDelivery = Math.min(
      100,
      Math.round(testBonus + taskRatio * 30 + deliverableRatio * 25)
    );
    const businessUnderstanding = Math.min(
      100,
      Math.round(35 + discoveryRatio * 40 + presAvg * 0.25)
    );

    const overallScore = Math.round(
      aiEngineering * 0.25 +
        problemSolving * 0.2 +
        clientCommunication * 0.2 +
        solutionDelivery * 0.2 +
        businessUnderstanding * 0.15
    );

    const strengths: string[] = [];
    const gaps: string[] = [];

    if (testEvidence.verifiedPassing) {
      strengths.push(`Verified automated test execution (${testEvidence.passedCount} passed, 0 failed).`);
    } else {
      gaps.push(
        'Missing passing automated test execution evidence. Technical delivery score is capped until real passing test output is provided.'
      );
    }

    if (discoveryRatio >= 0.5) {
      strengths.push('Uncovered key hidden stakeholder requirements during discovery.');
    } else {
      gaps.push('Complete more requirement discovery in the Client Meeting Simulator.');
    }

    if (presentation.turns.length > 0 && presAvg >= 70) {
      strengths.push(`Strong executive defense in Presentation Lab (${presAvg}/100).`);
    } else {
      gaps.push('Practice defending architecture, cost, and failure modes in the Presentation Lab.');
    }

    if (reflectionScore < 70) {
      gaps.push('Provide a deeper technical reflection explaining your trade-offs and edge cases.');
    } else {
      strengths.push('Clear independent understanding of implementation decisions and trade-offs.');
    }

    const readinessTier: FDEEvaluationReport['readinessTier'] = !testEvidence.verifiedPassing
      ? 'Incomplete Evidence'
      : overallScore >= 75
      ? 'Ready for Client Delivery'
      : 'Needs Refinement';

    if (readinessTier === 'Ready for Client Delivery') {
      missionService.updateMissionStatus(mission.id, 'completed');
    }

    const report: FDEEvaluationReport = {
      id: `eval_${randomUUID().slice(0, 8)}`,
      missionId: mission.id,
      overallScore,
      readinessTier,
      weights: {
        aiEngineering: { weight: 25, score: aiEngineering },
        problemSolving: { weight: 20, score: problemSolving },
        clientCommunication: { weight: 20, score: clientCommunication },
        solutionDelivery: { weight: 20, score: solutionDelivery },
        businessUnderstanding: { weight: 15, score: businessUnderstanding },
      },
      testEvidence,
      learningReflection: params.learningReflection.trim(),
      strengths,
      gaps,
      createdAt: new Date().toISOString(),
    };

    const updatedList = [report, ...(this.evaluations[mission.id] || [])];
    storageService.setCollectionItem('evaluations', mission.id, updatedList);
    return report;
  }

  private parseTestEvidence(rawOutput: string): TestEvidenceSummary {
    const text = rawOutput.trim();
    if (!text) {
      return {
        provided: false,
        verifiedPassing: false,
        passedCount: 0,
        failedCount: 0,
        summary: 'No test execution output provided.',
      };
    }

    const passedMatches = Array.from(text.matchAll(/(\d+)\s+passed/gi));
    const failedMatches = Array.from(text.matchAll(/(\d+)\s+failed/gi));
    const skippedMatches = Array.from(text.matchAll(/(\d+)\s+skipped/gi));

    const passedCount = passedMatches.length > 0 ? Number(passedMatches[passedMatches.length - 1][1]) : 0;
    const failedCount = failedMatches.reduce((sum, m) => sum + Number(m[1]), 0);
    const skippedCount = skippedMatches.reduce((sum, m) => sum + Number(m[1]), 0);

    const hasFailureKeyword = /\b(FAIL|FAILED|AssertionError|ERR_ASSERTION)\b/.test(text);
    const verifiedPassing = passedCount > 0 && failedCount === 0 && skippedCount === 0 && !hasFailureKeyword;

    return {
      provided: true,
      verifiedPassing,
      passedCount,
      failedCount,
      summary: verifiedPassing
        ? `Verified ${passedCount} passing tests with 0 failures.`
        : `Test output did not verify a clean pass (passed: ${passedCount}, failed: ${failedCount}, skipped: ${skippedCount}).`,
    };
  }
}

export const solutionEvaluationService = new SolutionEvaluationService();
