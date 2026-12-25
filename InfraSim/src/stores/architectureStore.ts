import { create } from 'zustand';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import type {
  ArchitectureGraph,
  ComponentConfig,
  ComponentType,
  InfraEdge,
  InfraNode,
  PricingProfile,
  PricingProviderId,
  ValidationIssue,
} from '@shared/types';
import {
  calculateNodeCapacityRps,
  cloneDefaultConfig,
  COMPONENT_CATALOG,
  isValidConnection,
  validateArchitecture,
  wouldCreateCycle,
} from '@shared/validators';
import { calculateNodeMonthlyCost, DEFAULT_PRICING_PROFILES } from '@shared/pricing-engine';

export type NavSection =
  | 'dashboard'
  | 'learning_path'
  | 'builder'
  | 'simulations'
  | 'decision_lab'
  | 'algorithms'
  | 'tech_library'
  | 'pattern_library'
  | 'reports'
  | 'scenarios'
  | 'cost'
  | 'saved'
  | 'docs'
  | 'settings';

interface HistorySnapshot {
  nodes: InfraNode[];
  edges: InfraEdge[];
}

interface ArchitectureState {
  projectName: string;
  architectureId: string;
  architectureName: string;
  activeSection: NavSection;
  isCanvasFullscreen: boolean;
  isPaletteOpen: boolean;
  nodes: InfraNode[];
  edges: InfraEdge[];
  selectedNodeId: string | null;
  saveStatus: 'saved' | 'unsaved' | 'saving';
  validationIssues: ValidationIssue[];
  connectionError: string | null;
  pricingProfileId: PricingProviderId;
  pricingProfiles: Record<PricingProviderId, PricingProfile>;
  past: HistorySnapshot[];
  future: HistorySnapshot[];

  setActiveSection: (section: NavSection) => void;
  toggleCanvasFullscreen: () => void;
  setCanvasFullscreen: (val: boolean) => void;
  togglePalette: () => void;
  setProjectName: (name: string) => void;
  setArchitectureName: (name: string) => void;
  setSelectedNodeId: (id: string | null) => void;
  clearConnectionError: () => void;
  setPricingProfileId: (id: PricingProviderId) => void;
  updatePricingProfileRate: (
    profileId: PricingProviderId,
    rateKey: keyof PricingProfile['rates'],
    value: number
  ) => void;

  addNode: (type: ComponentType, position: { x: number; y: number }) => string;
  updateNodeConfig: (nodeId: string, patch: Partial<ComponentConfig>) => void;
  updateNodeName: (nodeId: string, name: string) => void;
  updateNodeRegion: (nodeId: string, region: InfraNode['data']['region']) => void;
  duplicateNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;

  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;

  undo: () => void;
  redo: () => void;

  loadArchitecture: (graph: ArchitectureGraph) => void;
  resetToStarter: () => void;
  setSaveStatus: (status: 'saved' | 'unsaved' | 'saving') => void;
  applyLiveMetrics: (
    nodeMetrics: Record<
      string,
      {
        incomingRps: number;
        processedRps: number;
        failedRps: number;
        cpuUtilization: number;
        memoryUtilization: number;
        latencyMs: number;
        activeConnections: number;
        queueDepth?: number;
        activeReplicas?: number;
        cacheHitRatio?: number;
        healthStatus: InfraNode['data']['healthStatus'];
      }
    >,
    edgeMetrics: Record<string, { rps: number; isOverloaded: boolean }>
  ) => void;
  clearLiveMetrics: () => void;
}

function makeNode(
  id: string,
  type: ComponentType,
  position: { x: number; y: number },
  customName?: string,
  configOverride?: Partial<ComponentConfig>,
  profile: PricingProfile = DEFAULT_PRICING_PROFILES.generic
): InfraNode {
  const config = {
    ...cloneDefaultConfig(type),
    ...(configOverride ?? {}),
  } as ComponentConfig;
  const capacityRps = calculateNodeCapacityRps(type, config);
  const { monthlyCost } = calculateNodeMonthlyCost(type, config, profile);

  return {
    id,
    type,
    position,
    data: {
      id,
      name: customName ?? COMPONENT_CATALOG[type].label,
      type,
      config,
      healthStatus: 'healthy',
      capacityRps,
      estimatedMonthlyCost: monthlyCost,
    },
  };
}

function createStarterGraph(): { nodes: InfraNode[]; edges: InfraEdge[] } {
  const nodes: InfraNode[] = [
    makeNode('cdn-1', 'cdn', { x: 40, y: 180 }, 'Edge CDN'),
    makeNode('lb-1', 'load_balancer', { x: 300, y: 180 }, 'Primary Load Balancer'),
    makeNode('app-1', 'app_server', { x: 580, y: 180 }, 'API App Cluster'),
    makeNode('redis-1', 'redis_cache', { x: 880, y: 70 }, 'Redis Cache'),
    makeNode('pg-1', 'postgres_db', { x: 1180, y: 180 }, 'PostgreSQL Primary'),
    makeNode('mq-1', 'message_queue', { x: 580, y: 380 }, 'Async Job Queue'),
    makeNode('worker-1', 'worker_server', { x: 880, y: 380 }, 'Background Workers'),
  ];

  const edges: InfraEdge[] = [
    { id: 'e-cdn-lb', source: 'cdn-1', target: 'lb-1' },
    { id: 'e-lb-app', source: 'lb-1', target: 'app-1' },
    { id: 'e-app-redis', source: 'app-1', target: 'redis-1' },
    { id: 'e-redis-pg', source: 'redis-1', target: 'pg-1' },
    { id: 'e-app-pg', source: 'app-1', target: 'pg-1' },
    { id: 'e-app-mq', source: 'app-1', target: 'mq-1' },
    { id: 'e-mq-worker', source: 'mq-1', target: 'worker-1' },
    { id: 'e-worker-pg', source: 'worker-1', target: 'pg-1' },
  ];

  return { nodes, edges };
}

function recalculateNodes(
  nodes: InfraNode[],
  profile: PricingProfile
): InfraNode[] {
  return nodes.map((n) => {
    const capacityRps = calculateNodeCapacityRps(n.data.type, n.data.config);
    const { monthlyCost } = calculateNodeMonthlyCost(n.data.type, n.data.config, profile);
    return {
      ...n,
      data: {
        ...n.data,
        capacityRps,
        estimatedMonthlyCost: monthlyCost,
      },
    };
  });
}

const starter = createStarterGraph();

export const useArchitectureStore = create<ArchitectureState>((set, get) => ({
  projectName: 'Core Backend Platform',
  architectureId: 'arch-starter-1',
  architectureName: 'Production Web Stack',
  activeSection: 'builder',
  isCanvasFullscreen: false,
  isPaletteOpen: true,
  nodes: starter.nodes,
  edges: starter.edges,
  selectedNodeId: null,
  saveStatus: 'saved',
  validationIssues: validateArchitecture(starter.nodes, starter.edges),
  connectionError: null,
  pricingProfileId: 'generic',
  pricingProfiles: DEFAULT_PRICING_PROFILES,
  past: [],
  future: [],

  setActiveSection: (activeSection) => set({ activeSection, isCanvasFullscreen: false }),
  toggleCanvasFullscreen: () => set((s) => ({ isCanvasFullscreen: !s.isCanvasFullscreen })),
  setCanvasFullscreen: (isCanvasFullscreen) => set({ isCanvasFullscreen }),
  togglePalette: () => set((s) => ({ isPaletteOpen: !s.isPaletteOpen })),
  setProjectName: (projectName) => set({ projectName, saveStatus: 'unsaved' }),
  setArchitectureName: (architectureName) => set({ architectureName, saveStatus: 'unsaved' }),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  clearConnectionError: () => set({ connectionError: null }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  setPricingProfileId: (pricingProfileId) => {
    const profile = get().pricingProfiles[pricingProfileId];
    const nodes = recalculateNodes(get().nodes, profile);
    set({ pricingProfileId, nodes });
  },

  updatePricingProfileRate: (profileId, rateKey, value) => {
    const current = get().pricingProfiles;
    const updatedProfile: PricingProfile = {
      ...current[profileId],
      updatedAt: new Date().toISOString(),
      rates: {
        ...current[profileId].rates,
        [rateKey]: Math.max(0, value),
      },
    };
    const nextProfiles = { ...current, [profileId]: updatedProfile };
    const activeProfile = nextProfiles[get().pricingProfileId];
    const nodes = recalculateNodes(get().nodes, activeProfile);
    set({ pricingProfiles: nextProfiles, nodes, saveStatus: 'unsaved' });
  },

  addNode: (type, position) => {
    const state = get();
    const id = `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const count = state.nodes.filter((n) => n.data.type === type).length + 1;
    const name = `${COMPONENT_CATALOG[type].label} ${count}`;
    const profile = state.pricingProfiles[state.pricingProfileId];
    const newNode = makeNode(id, type, position, name, undefined, profile);
    const nextNodes = [...state.nodes, newNode];
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      nodes: nextNodes,
      selectedNodeId: id,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(nextNodes, state.edges),
    });
    return id;
  },

  updateNodeConfig: (nodeId, patch) => {
    const state = get();
    const profile = state.pricingProfiles[state.pricingProfileId];
    const nextNodes = state.nodes.map((node) => {
      if (node.id !== nodeId) return node;
      const nextConfig = { ...node.data.config, ...patch } as ComponentConfig;
      const capacityRps = calculateNodeCapacityRps(node.data.type, nextConfig);
      const { monthlyCost } = calculateNodeMonthlyCost(node.data.type, nextConfig, profile);
      return {
        ...node,
        data: {
          ...node.data,
          config: nextConfig,
          capacityRps,
          estimatedMonthlyCost: monthlyCost,
        },
      };
    });
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      nodes: nextNodes,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(nextNodes, state.edges),
    });
  },

  updateNodeName: (nodeId, name) => {
    const state = get();
    const nextNodes = state.nodes.map((node) =>
      node.id === nodeId ? { ...node, data: { ...node.data, name } } : node
    );
    set({
      nodes: nextNodes,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(nextNodes, state.edges),
    });
  },

  updateNodeRegion: (nodeId, region) => {
    const state = get();
    const nextNodes = state.nodes.map((node) =>
      node.id === nodeId ? { ...node, data: { ...node.data, region } } : node
    );
    set({ nodes: nextNodes, saveStatus: 'unsaved' });
  },

  duplicateNode: (nodeId) => {
    const state = get();
    const source = state.nodes.find((n) => n.id === nodeId);
    if (!source) return;
    const id = `${source.data.type}-${Date.now().toString(36)}`;
    const clone: InfraNode = {
      ...JSON.parse(JSON.stringify(source)),
      id,
      position: { x: source.position.x + 40, y: source.position.y + 40 },
      data: {
        ...JSON.parse(JSON.stringify(source.data)),
        id,
        name: `${source.data.name} (Copy)`,
      },
    };
    const nextNodes = [...state.nodes, clone];
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      nodes: nextNodes,
      selectedNodeId: id,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(nextNodes, state.edges),
    });
  },

  deleteNode: (nodeId) => {
    const state = get();
    const nextNodes = state.nodes.filter((n) => n.id !== nodeId);
    const nextEdges = state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      nodes: nextNodes,
      edges: nextEdges,
      selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(nextNodes, nextEdges),
    });
  },

  deleteEdge: (edgeId) => {
    const state = get();
    const nextEdges = state.edges.filter((e) => e.id !== edgeId);
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      edges: nextEdges,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(state.nodes, nextEdges),
    });
  },

  onNodesChange: (changes) => {
    const state = get();
    const nextNodes = applyNodeChanges(changes, state.nodes as any) as unknown as InfraNode[];
    const hasSignificantChange = changes.some((c) => c.type === 'remove');
    set({
      nodes: nextNodes,
      saveStatus: hasSignificantChange || changes.some((c) => c.type === 'position') ? 'unsaved' : state.saveStatus,
      validationIssues: hasSignificantChange
        ? validateArchitecture(nextNodes, state.edges)
        : state.validationIssues,
    });
  },

  onEdgesChange: (changes) => {
    const state = get();
    const nextEdges = applyEdgeChanges(changes, state.edges as any) as unknown as InfraEdge[];
    set({
      edges: nextEdges,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(state.nodes, nextEdges),
    });
  },

  onConnect: (connection) => {
    const state = get();
    if (!connection.source || !connection.target) return;
    const srcNode = state.nodes.find((n) => n.id === connection.source);
    const tgtNode = state.nodes.find((n) => n.id === connection.target);
    if (!srcNode || !tgtNode) return;

    const validity = isValidConnection(srcNode.data.type, tgtNode.data.type);
    if (!validity.valid) {
      set({ connectionError: validity.reason ?? 'Invalid connection.' });
      return;
    }

    if (wouldCreateCycle(state.nodes, state.edges, connection.source, connection.target)) {
      set({
        connectionError: `Circular dependency prevented: connecting ${srcNode.data.name} → ${tgtNode.data.name} creates a cycle.`,
      });
      return;
    }

    const exists = state.edges.some(
      (e) => e.source === connection.source && e.target === connection.target
    );
    if (exists) {
      set({ connectionError: 'This connection already exists.' });
      return;
    }

    const nextEdges = addEdge(
      {
        ...connection,
        id: `e-${connection.source}-${connection.target}-${Date.now().toString(36)}`,
      },
      state.edges as any
    ) as unknown as InfraEdge[];

    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      edges: nextEdges,
      connectionError: null,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(state.nodes, nextEdges),
    });
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    const nextPast = state.past.slice(0, -1);
    set({
      past: nextPast,
      future: [{ nodes: state.nodes, edges: state.edges }, ...state.future],
      nodes: previous.nodes,
      edges: previous.edges,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(previous.nodes, previous.edges),
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[0];
    const nextFuture = state.future.slice(1);
    set({
      past: [...state.past, { nodes: state.nodes, edges: state.edges }],
      future: nextFuture,
      nodes: next.nodes,
      edges: next.edges,
      saveStatus: 'unsaved',
      validationIssues: validateArchitecture(next.nodes, next.edges),
    });
  },

  loadArchitecture: (graph) => {
    const state = get();
    const profile = state.pricingProfiles[state.pricingProfileId];
    const nodes = recalculateNodes(graph.nodes, profile);
    set({
      past: [...state.past.slice(-39), { nodes: state.nodes, edges: state.edges }],
      future: [],
      architectureId: graph.id,
      architectureName: graph.name,
      nodes,
      edges: graph.edges,
      selectedNodeId: null,
      saveStatus: 'saved',
      validationIssues: validateArchitecture(nodes, graph.edges),
    });
  },

  resetToStarter: () => {
    const s = createStarterGraph();
    set({
      architectureId: 'arch-starter-1',
      architectureName: 'Production Web Stack',
      nodes: s.nodes,
      edges: s.edges,
      selectedNodeId: null,
      past: [],
      future: [],
      saveStatus: 'saved',
      validationIssues: validateArchitecture(s.nodes, s.edges),
    });
  },

  applyLiveMetrics: (nodeMetrics, edgeMetrics) => {
    const state = get();
    const nextNodes = state.nodes.map((node) => {
      const m = nodeMetrics[node.id];
      if (!m) return node;
      return {
        ...node,
        data: {
          ...node.data,
          healthStatus: m.healthStatus,
          liveMetrics: {
            incomingRps: m.incomingRps,
            processedRps: m.processedRps,
            failedRps: m.failedRps,
            cpuUtilization: m.cpuUtilization,
            memoryUtilization: m.memoryUtilization,
            latencyMs: m.latencyMs,
            activeConnections: m.activeConnections,
            queueDepth: m.queueDepth,
            activeReplicas: m.activeReplicas,
            cacheHitRatio: m.cacheHitRatio,
          },
        },
      };
    });
    const nextEdges = state.edges.map((edge) => {
      const em = edgeMetrics[edge.id];
      if (!em) return { ...edge, trafficRps: 0, isOverloaded: false };
      return {
        ...edge,
        trafficRps: em.rps,
        isOverloaded: em.isOverloaded,
      };
    });
    set({ nodes: nextNodes, edges: nextEdges });
  },

  clearLiveMetrics: () => {
    const state = get();
    const nextNodes = state.nodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        healthStatus: 'healthy' as const,
        liveMetrics: undefined,
      },
    }));
    const nextEdges = state.edges.map((edge) => ({
      ...edge,
      trafficRps: undefined,
      isOverloaded: false,
    }));
    set({ nodes: nextNodes, edges: nextEdges });
  },
}));
