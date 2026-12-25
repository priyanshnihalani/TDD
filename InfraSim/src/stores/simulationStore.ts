import { create } from 'zustand';
import type {
  ArchitectureCostEstimate,
  ArchitectureGraph,
  FailureType,
  InjectedFailure,
  SimulationResult,
  TrafficProfile,
} from '@shared/types';
import { runSimulation } from '@shared/simulation-engine';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import { useArchitectureStore } from './architectureStore';

export interface ComparisonSnapshot {
  archA: ArchitectureGraph;
  archB: ArchitectureGraph;
  resultA: SimulationResult;
  resultB: SimulationResult;
  costA: ArchitectureCostEstimate;
  costB: ArchitectureCostEstimate;
}

interface SimulationState {
  trafficProfile: TrafficProfile;
  failures: InjectedFailure[];
  result: SimulationResult | null;
  history: SimulationResult[];
  isPlaying: boolean;
  currentTickIndex: number;
  playbackSpeed: 1 | 2 | 4;
  comparison: ComparisonSnapshot | null;

  updateTrafficProfile: (patch: Partial<TrafficProfile>) => void;
  addFailure: (failure: Omit<InjectedFailure, 'id'>) => void;
  toggleFailure: (id: string) => void;
  removeFailure: (id: string) => void;
  clearFailures: () => void;

  executeSimulation: () => SimulationResult;
  play: () => void;
  pause: () => void;
  resetPlayback: () => void;
  stepForward: () => void;
  setTickIndex: (index: number) => void;
  setPlaybackSpeed: (speed: 1 | 2 | 4) => void;

  runComparison: (otherArch: ArchitectureGraph) => void;
  clearComparison: () => void;
}

const DEFAULT_TRAFFIC: TrafficProfile = {
  requestsPerSecond: 1200,
  concurrentUsers: 600,
  durationSeconds: 30,
  pattern: 'sudden_spike',
  readWriteRatio: 0.8,
  avgPayloadKb: 12,
  spikeMultiplier: 2.2,
  seed: 42,
};

function syncTickToCanvas(result: SimulationResult | null, tickIndex: number) {
  const archStore = useArchitectureStore.getState();
  if (!result || result.ticks.length === 0) {
    archStore.clearLiveMetrics();
    return;
  }
  const safeIdx = Math.min(Math.max(0, tickIndex), result.ticks.length - 1);
  const tick = result.ticks[safeIdx];
  const nodeMetrics: Parameters<typeof archStore.applyLiveMetrics>[0] = {};
  for (const [id, m] of Object.entries(tick.nodeMetrics)) {
    nodeMetrics[id] = {
      incomingRps: m.incomingRps,
      processedRps: m.processedRps,
      failedRps: m.failedRps,
      cpuUtilization: m.cpuUtilization,
      memoryUtilization: m.memoryUtilization,
      latencyMs: m.avgLatencyMs,
      activeConnections: m.activeConnections,
      queueDepth: m.queueDepth,
      activeReplicas: m.activeReplicas,
      cacheHitRatio: m.cacheHitRatio,
      healthStatus: m.healthStatus,
    };
  }
  const edgeMetrics: Parameters<typeof archStore.applyLiveMetrics>[1] = {};
  for (const [id, em] of Object.entries(tick.edgeMetrics)) {
    edgeMetrics[id] = { rps: em.rps, isOverloaded: em.isOverloaded };
  }
  archStore.applyLiveMetrics(nodeMetrics, edgeMetrics);
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  trafficProfile: DEFAULT_TRAFFIC,
  failures: [],
  result: null,
  history: [],
  isPlaying: false,
  currentTickIndex: 0,
  playbackSpeed: 1,
  comparison: null,

  updateTrafficProfile: (patch) =>
    set((s) => ({ trafficProfile: { ...s.trafficProfile, ...patch } })),

  addFailure: (failure) =>
    set((s) => ({
      failures: [
        ...s.failures,
        { ...failure, id: `fail-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}` },
      ],
    })),

  toggleFailure: (id) =>
    set((s) => ({
      failures: s.failures.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)),
    })),

  removeFailure: (id) =>
    set((s) => ({
      failures: s.failures.filter((f) => f.id !== id),
    })),

  clearFailures: () => set({ failures: [] }),

  executeSimulation: () => {
    const archState = useArchitectureStore.getState();
    const profile = archState.pricingProfiles[archState.pricingProfileId];
    const { trafficProfile, failures } = get();

    const result = runSimulation(
      {
        id: archState.architectureId,
        name: archState.architectureName,
        nodes: archState.nodes,
        edges: archState.edges,
      },
      trafficProfile,
      failures,
      profile
    );

    syncTickToCanvas(result, 0);
    set((s) => ({
      result,
      history: [result, ...s.history.slice(0, 9)],
      currentTickIndex: 0,
      isPlaying: true,
    }));
    return result;
  },

  play: () => {
    const state = get();
    if (!state.result) {
      state.executeSimulation();
      return;
    }
    if (state.currentTickIndex >= state.result.ticks.length - 1) {
      syncTickToCanvas(state.result, 0);
      set({ currentTickIndex: 0, isPlaying: true });
    } else {
      set({ isPlaying: true });
    }
  },

  pause: () => set({ isPlaying: false }),

  resetPlayback: () => {
    useArchitectureStore.getState().clearLiveMetrics();
    set({ isPlaying: false, currentTickIndex: 0, result: null });
  },

  stepForward: () => {
    const { result, currentTickIndex } = get();
    if (!result) return;
    const next = currentTickIndex + 1;
    if (next >= result.ticks.length) {
      set({ isPlaying: false });
      return;
    }
    syncTickToCanvas(result, next);
    set({ currentTickIndex: next });
  },

  setTickIndex: (index) => {
    const { result } = get();
    if (!result) return;
    const clamped = Math.min(Math.max(0, index), result.ticks.length - 1);
    syncTickToCanvas(result, clamped);
    set({ currentTickIndex: clamped });
  },

  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

  runComparison: (otherArch) => {
    const archState = useArchitectureStore.getState();
    const profile = archState.pricingProfiles[archState.pricingProfileId];
    const { trafficProfile, failures } = get();

    const archA: ArchitectureGraph = {
      id: archState.architectureId,
      name: archState.architectureName,
      nodes: archState.nodes,
      edges: archState.edges,
      updatedAt: new Date().toISOString(),
    };

    const resultA = runSimulation(archA, trafficProfile, failures, profile);
    const resultB = runSimulation(otherArch, trafficProfile, failures, profile);

    const costA = calculateArchitectureCost(
      archA.nodes,
      profile,
      resultA.summary.avgThroughputRps,
      trafficProfile.avgPayloadKb,
      resultA.summary.avgThroughputRps
    );
    const costB = calculateArchitectureCost(
      otherArch.nodes,
      profile,
      resultB.summary.avgThroughputRps,
      trafficProfile.avgPayloadKb,
      resultB.summary.avgThroughputRps
    );

    set({
      comparison: {
        archA,
        archB: otherArch,
        resultA,
        resultB,
        costA,
        costB,
      },
    });
  },

  clearComparison: () => set({ comparison: null }),
}));

export function createQuickFailure(
  type: FailureType,
  label: string,
  targetNodeId?: string
): Omit<InjectedFailure, 'id'> {
  return {
    type,
    label,
    targetNodeId,
    enabled: true,
    latencyIncreaseMs: type === 'network_latency' ? 150 : undefined,
    packetLossRatio: type === 'packet_loss' ? 0.15 : undefined,
    spikeMultiplier: type === 'traffic_spike' ? 3 : undefined,
  };
}
