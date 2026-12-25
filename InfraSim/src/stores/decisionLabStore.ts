import { create } from 'zustand';
import type {
  ArchitectureCostEstimate,
  ArchitectureGraph,
  DecisionAdvisorResponse,
  DecisionReport,
  SimulationResult,
} from '@shared/types';
import { runSimulation } from '@shared/simulation-engine';
import { calculateArchitectureCost } from '@shared/pricing-engine';
import {
  applyTechnologySwitch,
  convertSyncToAsync,
  type SwitchTargetOption,
} from '@/features/decision-lab/techSwitcher';
import { useArchitectureStore } from './architectureStore';
import { useSimulationStore } from './simulationStore';

export interface ArchitectureVariant {
  id: string;
  name: string;
  graph: ArchitectureGraph;
  changesSummary: string[];
  result?: SimulationResult;
  cost?: ArchitectureCostEstimate;
}

interface DecisionLabState {
  variants: ArchitectureVariant[];
  reports: DecisionReport[];
  advisorResponse: DecisionAdvisorResponse | null;

  cloneCurrentAsVariant: (label?: string) => void;
  removeVariant: (id: string) => void;
  switchTechnologyInVariant: (
    variantId: string,
    nodeId: string,
    target: SwitchTargetOption
  ) => void;
  convertVariantSyncToAsync: (variantId: string) => void;
  runAllVariants: () => void;
  generateReport: (originalId: string, alternativeId: string) => DecisionReport | null;
  setAdvisorResponse: (res: DecisionAdvisorResponse | null) => void;
}

export const useDecisionLabStore = create<DecisionLabState>((set, get) => ({
  variants: [],
  reports: [],
  advisorResponse: null,

  cloneCurrentAsVariant: (label) => {
    const arch = useArchitectureStore.getState();
    const idx = get().variants.length + 1;
    const id = `var-${Date.now().toString(36)}-${idx}`;
    const clonedGraph: ArchitectureGraph = {
      id,
      name: label || `${arch.architectureName} (Variant ${String.fromCharCode(64 + idx)})`,
      nodes: JSON.parse(JSON.stringify(arch.nodes)),
      edges: JSON.parse(JSON.stringify(arch.edges)),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({
      variants: [
        ...s.variants,
        {
          id,
          name: clonedGraph.name,
          graph: clonedGraph,
          changesSummary: idx === 1 ? ['Baseline clone of active architecture'] : ['Cloned from active architecture'],
        },
      ],
    }));
  },

  removeVariant: (id) =>
    set((s) => ({ variants: s.variants.filter((v) => v.id !== id) })),

  switchTechnologyInVariant: (variantId, nodeId, target) => {
    set((s) => ({
      variants: s.variants.map((v) => {
        if (v.id !== variantId) return v;
        const oldNode = v.graph.nodes.find((n) => n.id === nodeId);
        const { nodes, edges } = applyTechnologySwitch(
          v.graph.nodes,
          v.graph.edges,
          nodeId,
          target
        );
        return {
          ...v,
          graph: { ...v.graph, nodes, edges, updatedAt: new Date().toISOString() },
          changesSummary: [
            ...v.changesSummary,
            `Switched ${oldNode?.data.name ?? nodeId} → ${target.label}`,
          ],
          result: undefined,
          cost: undefined,
        };
      }),
    }));
  },

  convertVariantSyncToAsync: (variantId) => {
    set((s) => ({
      variants: s.variants.map((v) => {
        if (v.id !== variantId) return v;
        const { nodes, edges, converted } = convertSyncToAsync(v.graph.nodes, v.graph.edges);
        if (!converted) return v;
        return {
          ...v,
          graph: { ...v.graph, nodes, edges, updatedAt: new Date().toISOString() },
          changesSummary: [
            ...v.changesSummary,
            'Converted direct App→DB sync path to Async Kafka + Worker pipeline',
          ],
          result: undefined,
          cost: undefined,
        };
      }),
    }));
  },

  runAllVariants: () => {
    const archState = useArchitectureStore.getState();
    const simState = useSimulationStore.getState();
    const profile = archState.pricingProfiles[archState.pricingProfileId];
    const { trafficProfile, failures } = simState;

    set((s) => ({
      variants: s.variants.map((v) => {
        const result = runSimulation(v.graph, trafficProfile, failures, profile);
        const cost = calculateArchitectureCost(
          v.graph.nodes,
          profile,
          result.summary.avgThroughputRps,
          trafficProfile.avgPayloadKb,
          result.summary.avgThroughputRps
        );
        return { ...v, result, cost };
      }),
    }));
  },

  generateReport: (originalId, alternativeId) => {
    const { variants } = get();
    const orig = variants.find((v) => v.id === originalId);
    const alt = variants.find((v) => v.id === alternativeId);
    if (!orig?.result || !alt?.result || !orig.cost || !alt.cost) return null;

    const simState = useSimulationStore.getState();
    const report: DecisionReport = {
      id: `rep-${Date.now().toString(36)}`,
      title: `${orig.name} vs ${alt.name}`,
      createdAt: new Date().toISOString(),
      originalArchitectureName: orig.name,
      alternativeArchitectureName: alt.name,
      changesIntroduced: alt.changesSummary,
      assumptions: [
        `Workload: ${simState.trafficProfile.requestsPerSecond} base RPS (${simState.trafficProfile.pattern}, ${simState.trafficProfile.durationSeconds}s, seed=${simState.trafficProfile.seed}).`,
        `Read/Write split: ${Math.round(simState.trafficProfile.readWriteRatio * 100)}% reads.`,
        `Pricing Profile: ${orig.cost.profileName} (v${orig.cost.profileVersion}) — illustrative estimates only.`,
      ],
      performanceComparison: [
        {
          metric: 'Average Latency',
          original: `${orig.result.summary.avgLatencyMs.toFixed(1)} ms`,
          alternative: `${alt.result.summary.avgLatencyMs.toFixed(1)} ms`,
          delta: `${(alt.result.summary.avgLatencyMs - orig.result.summary.avgLatencyMs).toFixed(1)} ms`,
        },
        {
          metric: 'P95 Latency',
          original: `${orig.result.summary.p95LatencyMs.toFixed(1)} ms`,
          alternative: `${alt.result.summary.p95LatencyMs.toFixed(1)} ms`,
          delta: `${(alt.result.summary.p95LatencyMs - orig.result.summary.p95LatencyMs).toFixed(1)} ms`,
        },
        {
          metric: 'Throughput',
          original: `${orig.result.summary.avgThroughputRps.toFixed(1)} rps`,
          alternative: `${alt.result.summary.avgThroughputRps.toFixed(1)} rps`,
          delta: `${(alt.result.summary.avgThroughputRps - orig.result.summary.avgThroughputRps).toFixed(1)} rps`,
        },
        {
          metric: 'Error Rate',
          original: `${orig.result.summary.overallErrorRatePercent.toFixed(2)}%`,
          alternative: `${alt.result.summary.overallErrorRatePercent.toFixed(2)}%`,
          delta: `${(alt.result.summary.overallErrorRatePercent - orig.result.summary.overallErrorRatePercent).toFixed(2)}%`,
        },
      ],
      costComparison: {
        originalMonthlyUsd: orig.cost.totalMonthlyUsd,
        alternativeMonthlyUsd: alt.cost.totalMonthlyUsd,
        deltaMonthlyUsd: Math.round((alt.cost.totalMonthlyUsd - orig.cost.totalMonthlyUsd) * 100) / 100,
        originalCostPerMillion: orig.cost.costPerMillionRequestsUsd,
        alternativeCostPerMillion: alt.cost.costPerMillionRequestsUsd,
      },
      failureResilienceComparison: {
        originalSurvived: orig.result.summary.survived,
        alternativeSurvived: alt.result.summary.survived,
        originalErrorRate: orig.result.summary.overallErrorRatePercent,
        alternativeErrorRate: alt.result.summary.overallErrorRatePercent,
      },
      bottlenecksIdentified: [
        `Original bottleneck: ${orig.result.summary.bottleneckNodeName ?? 'None'}`,
        `Alternative bottleneck: ${alt.result.summary.bottleneckNodeName ?? 'None'}`,
      ],
      operationalTradeoffs: [
        ...alt.changesSummary,
        `SPOFs: Original (${orig.result.summary.singlePointsOfFailure.length}) vs Alternative (${alt.result.summary.singlePointsOfFailure.length}).`,
      ],
      advisorSummary:
        alt.result.summary.overallErrorRatePercent < orig.result.summary.overallErrorRatePercent
          ? `${alt.name} reduced error rate under identical workload.`
          : `${orig.name} performed similarly or better at lower complexity/cost.`,
    };

    set((s) => ({ reports: [report, ...s.reports] }));
    return report;
  },

  setAdvisorResponse: (advisorResponse) => set({ advisorResponse }),
}));
