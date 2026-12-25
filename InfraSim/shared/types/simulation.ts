import type { CloudRegion, NodeHealthStatus } from './architecture';

export type TrafficPattern =
  | 'constant'
  | 'gradual_ramp'
  | 'sudden_spike'
  | 'daily_cycle'
  | 'random';

export interface TrafficProfile {
  requestsPerSecond: number;
  concurrentUsers: number;
  durationSeconds: number;
  pattern: TrafficPattern;
  readWriteRatio: number; // 0 to 1 (fraction of reads)
  avgPayloadKb: number;
  spikeMultiplier: number;
  seed: number;
  /** 0 (uniform) to 1 (extreme hot-key/hot-partition skew) */
  hotKeySkew?: number;
}

export type FailureType =
  | 'node_crash'
  | 'region_outage'
  | 'network_latency'
  | 'packet_loss'
  | 'traffic_spike'
  | 'db_connection_exhaustion';

export interface InjectedFailure {
  id: string;
  type: FailureType;
  targetNodeId?: string;
  targetRegion?: CloudRegion;
  /** Additional latency in ms for network_latency */
  latencyIncreaseMs?: number;
  /** Loss fraction 0-1 for packet_loss */
  packetLossRatio?: number;
  /** Multiplier for traffic_spike */
  spikeMultiplier?: number;
  enabled: boolean;
  label: string;
}

export interface ScalingEvent {
  tick: number;
  nodeId: string;
  nodeName: string;
  fromReplicas: number;
  toReplicas: number;
  reason: string;
  cpuUtilization: number;
}

export interface NodeTickMetrics {
  nodeId: string;
  nodeName: string;
  incomingRps: number;
  processedRps: number;
  failedRps: number;
  queuedRequests: number;
  droppedRequests: number;
  avgLatencyMs: number;
  cpuUtilization: number; // 0-100
  memoryUtilization: number; // 0-100
  activeConnections: number;
  connectionPoolUtilization: number; // 0-100
  cacheHitRatio?: number;
  queueDepth?: number;
  activeReplicas?: number;
  healthStatus: NodeHealthStatus;
}

export interface EdgeTickMetrics {
  edgeId: string;
  source: string;
  target: string;
  rps: number;
  isOverloaded: boolean;
}

export interface SimulationTick {
  tick: number; // seconds elapsed
  incomingRps: number;
  successfulRps: number;
  failedRps: number;
  queuedRequests: number;
  droppedRequests: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  throughputRps: number;
  avgCpuUtilization: number;
  avgMemoryUtilization: number;
  dbUtilization: number;
  cacheHitRatio: number;
  queueDepth: number;
  errorRatePercent: number;
  replicationLagMs: number;
  staleReadPercent: number;
  bottleneckNodeId: string | null;
  bottleneckNodeName: string | null;
  nodeMetrics: Record<string, NodeTickMetrics>;
  edgeMetrics: Record<string, EdgeTickMetrics>;
  estimatedHourlyCostUsd: number;
}

export interface SimulationSummary {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  droppedRequests: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  peakThroughputRps: number;
  avgThroughputRps: number;
  overallErrorRatePercent: number;
  peakCpuUtilization: number;
  peakMemoryUtilization: number;
  peakDbUtilization: number;
  avgCacheHitRatio: number;
  peakQueueDepth: number;
  peakReplicationLagMs: number;
  avgStaleReadPercent: number;
  bottleneckNodeId: string | null;
  bottleneckNodeName: string | null;
  singlePointsOfFailure: string[];
  survived: boolean;
}

export interface SimulationResult {
  id: string;
  architectureId: string;
  architectureName: string;
  trafficProfile: TrafficProfile;
  failures: InjectedFailure[];
  ticks: SimulationTick[];
  scalingEvents: ScalingEvent[];
  summary: SimulationSummary;
  isEstimate: true;
  disclaimer: string;
  createdAt: string;
}
