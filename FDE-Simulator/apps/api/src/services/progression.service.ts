import { MISSIONS } from '../data/missions.js';
import { CLIENT_SCENARIOS } from '../data/scenarios.js';
import { CLIENT_PERSONAS } from '../data/personas.js';
import { storageService } from './storage.service.js';
import { scenarioTrainingService } from './scenario-training.service.js';
import { solutionEvaluationService } from './solution-evaluation.service.js';

export interface ProgressionState {
  currentLevel: 1 | 2 | 3;
  levelTitle: string;
  unlockAllMode: boolean;
  unlockedMissionIds: string[];
  unlockedScenarioIds: string[];
  unlockedPersonaIds: string[];
  level2Unlocked: boolean;
  level3Unlocked: boolean;
  level2Requirement: string;
  level3Requirement: string;
  nextAction: {
    label: string;
    to: string;
    reason: string;
  };
}

export class ProgressionService {
  getUnlockAllMode(): boolean {
    const prefs = storageService.getCollection<boolean>('prefs');
    return Boolean(prefs.unlockAllMode);
  }

  setUnlockAllMode(enabled: boolean): ProgressionState {
    storageService.setCollectionItem('prefs', 'unlockAllMode', enabled);
    return this.getProgression();
  }

  getProgression(): ProgressionState {
    const unlockAllMode = this.getUnlockAllMode();
    const sessions = storageService.listSessions();
    const evals = solutionEvaluationService.listAllEvaluations();

    const allScenarioAttempts = CLIENT_SCENARIOS.flatMap((s) =>
      scenarioTrainingService.listAttemptsForScenario(s.id)
    );

    const hasDiscoveryProgress = sessions.some((s) => s.discoveredReqIds.length >= 2);
    const hasFoundationScenarioPass = allScenarioAttempts.some((a) => a.score >= 60);
    const level2Unlocked = unlockAllMode || hasDiscoveryProgress || hasFoundationScenarioPass;

    const hasIntermediateWin =
      allScenarioAttempts.some((a) => a.score >= 75) ||
      evals.some((e) => e.overallScore >= 65) ||
      MISSIONS.some(
        (m) =>
          m.difficulty === 'Intermediate' &&
          storageService.getMissionStatus(m.id) === 'completed'
      );
    const level3Unlocked = unlockAllMode || hasIntermediateWin;

    const currentLevel: 1 | 2 | 3 = level3Unlocked ? 3 : level2Unlocked ? 2 : 1;
    const levelTitle =
      currentLevel === 1
        ? 'Level 1 · Discovery & Foundations'
        : currentLevel === 2
        ? 'Level 2 · Stakeholder Pushback & Delivery'
        : 'Level 3 · CTO Architecture & Crisis Defense';

    const unlockedMissionIds = MISSIONS.filter((m) => {
      if (unlockAllMode) return true;
      if (m.difficulty === 'Foundation') return true;
      if (m.difficulty === 'Intermediate') return level2Unlocked;
      return level3Unlocked;
    }).map((m) => m.id);

    const unlockedScenarioIds = CLIENT_SCENARIOS.filter((s) => {
      if (unlockAllMode) return true;
      if (s.difficulty === 'Foundation') return true;
      if (s.difficulty === 'Intermediate') return level2Unlocked;
      return level3Unlocked;
    }).map((s) => s.id);

    const unlockedPersonaIds = CLIENT_PERSONAS.filter((p) => {
      if (unlockAllMode) return true;
      if (p.roleType === 'business_owner') return true;
      if (p.roleType === 'operations_manager' || p.roleType === 'product_manager') {
        return level2Unlocked;
      }
      return level3Unlocked;
    }).map((p) => p.id);

    const nextAction = !level2Unlocked
      ? {
          label: 'Start Level 1: Meet Meera Nair',
          to: '/missions/mission-knowledge-base-assistant/meeting',
          reason: 'Uncover 2+ requirements in a discovery call (or score 60%+ in a Foundation scenario) to unlock Level 2.',
        }
      : !level3Unlocked
      ? {
          label: 'Start Level 2: Cost Escalation Drill',
          to: '/scenarios/scenario-cost-escalation',
          reason: 'Score 75%+ in an Intermediate drill or complete a mission evaluation to unlock the CTO & Level 3.',
        }
      : {
          label: 'Start Level 3: AI Data Deletion Auditor',
          to: '/missions/mission-data-deletion-auditor/meeting',
          reason: 'All 3 levels unlocked! Tackle CTO Arjun Mehta and production crisis simulations.',
        };

    return {
      currentLevel,
      levelTitle,
      unlockAllMode,
      unlockedMissionIds,
      unlockedScenarioIds,
      unlockedPersonaIds,
      level2Unlocked,
      level3Unlocked,
      level2Requirement: 'Uncover 2+ requirements in a Level 1 meeting or score 60%+ in a Level 1 scenario',
      level3Requirement: 'Score 75%+ in a scenario drill or 65%+ in a Final Evaluation',
      nextAction,
    };
  }
}

export const progressionService = new ProgressionService();
