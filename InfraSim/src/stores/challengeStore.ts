import { create } from 'zustand';
import type { ChallengeEvaluation } from '@shared/types';
import { evaluateChallenge } from '@shared/simulation-engine';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import { PREBUILT_SCENARIOS } from '@/features/scenarios/prebuiltScenarios';
import { useArchitectureStore } from './architectureStore';
import { useSimulationStore } from './simulationStore';

const STORAGE_KEY = 'infrasim_challenge_mastery_v1';

function loadPersisted(): Record<string, ChallengeEvaluation> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Record<
      string,
      ChallengeEvaluation
    >;
  } catch {
    return {};
  }
}

interface ChallengeState {
  activeScenarioId: string | null;
  evaluations: Record<string, ChallengeEvaluation>;
  lastEvaluation: ChallengeEvaluation | null;

  setActiveScenarioId: (id: string | null) => void;
  verifyActiveChallenge: () => ChallengeEvaluation | null;
}

export const useChallengeStore = create<ChallengeState>((set, get) => ({
  activeScenarioId: null,
  evaluations: loadPersisted(),
  lastEvaluation: null,

  setActiveScenarioId: (activeScenarioId) => set({ activeScenarioId }),

  verifyActiveChallenge: () => {
    const { activeScenarioId, evaluations } = get();
    const scenario = PREBUILT_SCENARIOS.find((s) => s.id === activeScenarioId);
    if (!scenario) return null;

    const archState = useArchitectureStore.getState();
    const simState = useSimulationStore.getState();
    const simResult = simState.result ?? simState.executeSimulation();

    const cost = calculateArchitectureCost(
      archState.nodes,
      archState.pricingProfiles[archState.pricingProfileId],
      simResult.summary.avgThroughputRps,
      simState.trafficProfile.avgPayloadKb,
      simResult.summary.avgThroughputRps
    );

    const evaluation = evaluateChallenge(scenario, simResult, cost);
    const nextEvaluations = {
      ...evaluations,
      [scenario.id]:
        evaluations[scenario.id]?.passed && !evaluation.passed
          ? evaluations[scenario.id]
          : evaluation,
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEvaluations));
    } catch {
      // ignore storage errors
    }

    set({ evaluations: nextEvaluations, lastEvaluation: evaluation });
    return evaluation;
  },
}));
