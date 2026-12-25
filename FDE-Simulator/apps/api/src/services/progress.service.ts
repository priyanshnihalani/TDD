import { DashboardSummary } from '../types.js';
import { clientPersonaService } from './client-persona.service.js';
import { missionService } from './mission.service.js';
import { storageService } from './storage.service.js';
import { solutionEvaluationService } from './solution-evaluation.service.js';
import { presentationLabService } from './presentation-lab.service.js';
import { scenarioTrainingService } from './scenario-training.service.js';

export class ProgressService {
  getDashboardSummary(): DashboardSummary {
    const missions = missionService.listMissions();
    const sessions = storageService.listSessions();
    const evals = solutionEvaluationService.listAllEvaluations();

    const activeMissionsCount = missions.filter((m) => m.status === 'in_progress').length;
    const completedMissionsCount = missions.filter((m) => m.status === 'completed').length;

    const averageSatisfaction =
      sessions.length > 0
        ? Math.round(sessions.reduce((sum, s) => sum + s.satisfactionScore, 0) / sessions.length)
        : 0;

    const avgDiscoveryRatio =
      sessions.length > 0
        ? sessions.reduce((sum, s) => {
            const m = missionService.getMissionById(s.missionId);
            const total = m?.discoverableRequirements.length || 1;
            return sum + s.discoveredReqIds.length / total;
          }, 0) / sessions.length
        : 0;

    const avgEval = (key: keyof (typeof evals)[number]['weights']) =>
      evals.length > 0
        ? Math.round(evals.reduce((s, e) => s + e.weights[key].score, 0) / evals.length)
        : null;

    // Count real scenario & presentation activity
    const scenarioScores = scenarioTrainingService
      .listScenarios()
      .flatMap((sc) => scenarioTrainingService.listAttemptsForScenario(sc.id))
      .map((a) => a.score);
    const avgScenarioScore =
      scenarioScores.length > 0
        ? Math.round(scenarioScores.reduce((a, b) => a + b, 0) / scenarioScores.length)
        : 0;

    const presentationTurns = missions
      .map((m) => presentationLabService.getOrCreateSession(m.id))
      .filter((p) => p.turns.length > 0);
    const avgPresScore =
      presentationTurns.length > 0
        ? Math.round(
            presentationTurns.reduce((s, p) => s + p.averageScore, 0) / presentationTurns.length
          )
        : 0;

    const hasAnyActivity =
      sessions.length > 0 ||
      evals.length > 0 ||
      scenarioScores.length > 0 ||
      presentationTurns.length > 0;

    const commScore =
      avgEval('clientCommunication') ??
      (sessions.length > 0 || scenarioScores.length > 0
        ? Math.round(
            (averageSatisfaction * (sessions.length > 0 ? 1 : 0) +
              avgScenarioScore * (scenarioScores.length > 0 ? 1 : 0)) /
              ((sessions.length > 0 ? 1 : 0) + (scenarioScores.length > 0 ? 1 : 0))
          )
        : 0);

    const businessScore =
      avgEval('businessUnderstanding') ??
      (sessions.length > 0 ? Math.round(avgDiscoveryRatio * 60 + averageSatisfaction * 0.4) : 0);

    const aiEngScore =
      avgEval('aiEngineering') ?? (avgPresScore > 0 ? avgPresScore : 0);

    const problemScore =
      avgEval('problemSolving') ??
      (sessions.length > 0 ? Math.round(avgDiscoveryRatio * 100) : 0);

    const deliveryScore =
      avgEval('solutionDelivery') ??
      (completedMissionsCount > 0 ? Math.min(100, completedMissionsCount * 25) : 0);

    const skills: DashboardSummary['skills'] = [
      {
        name: 'AI Engineering',
        weight: 25,
        score: aiEngScore,
        trend: aiEngScore >= 65 ? 'up' : 'stable',
      },
      {
        name: 'Problem Solving',
        weight: 20,
        score: problemScore,
        trend: problemScore >= 65 ? 'up' : 'stable',
      },
      {
        name: 'Client Communication',
        weight: 20,
        score: commScore,
        trend: commScore >= 65 ? 'up' : 'needs_focus',
      },
      {
        name: 'Solution Delivery',
        weight: 20,
        score: deliveryScore,
        trend: completedMissionsCount > 0 ? 'up' : 'needs_focus',
      },
      {
        name: 'Business Understanding',
        weight: 15,
        score: businessScore,
        trend: businessScore >= 60 ? 'up' : 'needs_focus',
      },
    ];

    const recentSessions = sessions.slice(0, 5).map((s) => {
      const m = missionService.getMissionById(s.missionId);
      const p = clientPersonaService.getPersonaById(s.personaId);
      return {
        sessionId: s.id,
        missionId: s.missionId,
        missionTitle: m?.title || s.missionId,
        personaName: p?.name || s.personaId,
        personaRole: p?.designation || 'Stakeholder',
        stage: s.stage,
        emotion: s.currentEmotion,
        satisfactionScore: s.satisfactionScore,
        discoveredCount: s.discoveredReqIds.length,
        totalDiscoverable: m?.discoverableRequirements.length || 0,
        updatedAt: s.updatedAt,
      };
    });

    const areasNeedingImprovement: string[] = [];
    if (!hasAnyActivity) {
      areasNeedingImprovement.push(
        'Start your first mission or client scenario to generate real skill metrics.'
      );
    } else {
      if (avgDiscoveryRatio < 0.6 && sessions.length > 0) {
        areasNeedingImprovement.push(
          'Ask more targeted discovery questions around security, data formats, and edge cases.'
        );
      }
      if (averageSatisfaction < 65 && sessions.length > 0) {
        areasNeedingImprovement.push(
          'Connect technical recommendations directly to stakeholder priorities (ROI for founders, deterministic checks for CTOs).'
        );
      }
      if (completedMissionsCount === 0) {
        areasNeedingImprovement.push(
          'Complete a Final FDE Evaluation with passing test evidence to mark a mission Delivered.'
        );
      }
    }

    return {
      activeMissionsCount,
      completedMissionsCount,
      totalSessions: sessions.length,
      averageSatisfaction,
      skills,
      recentSessions,
      areasNeedingImprovement,
    };
  }
}

export const progressService = new ProgressService();
