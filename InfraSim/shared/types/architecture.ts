import type {
  ApiProtocolConfig,
  BullMqConfig,
  GcpPubSubConfig,
  KafkaClusterConfig,
  PatternNodeConfig,
  RabbitMqConfig,
  RedisStreamsConfig,
} from './decisionLab';

export type ComponentType =
  | 'client_browser'
  | 'cdn'
  | 'load_balancer'
  | 'app_server'
  | 'redis_cache'
  | 'postgres_db'
  | 'message_queue'
  | 'worker_server'
  | 'api_protocol'
  | 'kafka_cluster'
  | 'rabbitmq_broker'
  | 'gcp_pubsub'
  | 'bullmq_queue'
  | 'redis_streams'
  | 'pattern_node';

export type ComponentCategory =
  | 'Networking'
  | 'Compute'
  | 'Storage'
  | 'Caching'
  | 'Messaging'
  | 'Infrastructure';

export type NodeHealthStatus = 'healthy' | 'degraded' | 'overloaded' | 'failed';

export type LoadBalancerAlgorithm =
  | 'round_robin'
  | 'least_connections'
  | 'weighted_round_robin';

export interface LoadBalancerConfig {
  algorithm: LoadBalancerAlgorithm;
  maxConnections: number;
  healthCheckIntervalSec: number;
  healthCheckEnabled: boolean;
  timeoutMs: number;
  instances: number;
}

export interface AppServerConfig {
  instanceType: 'small' | 'medium' | 'large' | 'xlarge';
  cpuCores: number;
  ramGb: number;
  maxConcurrentRequests: number;
  processingTimeMs: number;
  maxRps: number;
  replicas: number;
  autoScalingEnabled: boolean;
  minReplicas: number;
  maxReplicas: number;
  cpuScalingThreshold: number;
  scaleDownThreshold: number;
  scalingCooldownSec: number;
}

export interface RedisCacheConfig {
  instanceSize: 'cache.t3.micro' | 'cache.t3.small' | 'cache.r6g.large' | 'cache.r6g.xlarge';
  memorySizeGb: number;
  cacheHitRatio: number; // 0 to 1
  ttlSec: number;
  maxConnections: number;
}

export interface PostgresDbConfig {
  instanceSize: 'db.t3.small' | 'db.m6i.large' | 'db.r6i.xlarge' | 'db.r6i.2xlarge';
  cpuCores: number;
  ramGb: number;
  maxConnections: number;
  maxQps: number;
  storageCapacityGb: number;
  readWriteRatio: number; // 0 to 1 (fraction of reads)
  readReplicas: number;
  consistencyMode?: 'eventual' | 'strong';
}

export interface MessageQueueConfig {
  queueType: 'standard' | 'fifo' | 'kafka_topic';
  maxQueueSize: number;
  messageProcessingRate: number;
  workers: number;
  retryLimit: number;
  dlqEnabled: boolean;
}

export interface WorkerServerConfig {
  cpuCores: number;
  ramGb: number;
  processingTimeMs: number;
  workers: number;
  maxConcurrentJobs: number;
}

export interface ClientBrowserConfig {
  clientType: 'web_browser' | 'mobile_app' | 'api_client';
  concurrentUsers: number;
}

export interface CdnConfig {
  cacheHitRatio: number; // 0 to 1
  bandwidthGbps: number;
  cacheTtlSec: number;
  geoDistribution: 'single_region' | 'multi_region' | 'global_edge';
}

export type ComponentConfig =
  | ClientBrowserConfig
  | LoadBalancerConfig
  | AppServerConfig
  | RedisCacheConfig
  | PostgresDbConfig
  | MessageQueueConfig
  | WorkerServerConfig
  | CdnConfig
  | ApiProtocolConfig
  | KafkaClusterConfig
  | RabbitMqConfig
  | GcpPubSubConfig
  | BullMqConfig
  | RedisStreamsConfig
  | PatternNodeConfig;

export type CloudRegion = 'us-east' | 'eu-west' | 'ap-south';

export interface InfraNodeData {
  id: string;
  name: string;
  type: ComponentType;
  config: ComponentConfig;
  healthStatus: NodeHealthStatus;
  region?: CloudRegion;
  /** Optional runtime failure flag injected by user */
  injectedFailure?: boolean;
  /** Computed capacity summary (e.g. max RPS or storage) */
  capacityRps: number;
  /** Estimated monthly cost in USD */
  estimatedMonthlyCost: number;
  /** Optional live metrics populated during simulation */
  liveMetrics?: {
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
  };
}

export interface InfraNode {
  id: string;
  type: ComponentType;
  position: { x: number; y: number };
  data: InfraNodeData;
}

export interface InfraEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  /** Live traffic RPS flowing through this edge during simulation */
  trafficRps?: number;
  /** Whether edge is degraded/overloaded */
  isOverloaded?: boolean;
}

export interface ArchitectureGraph {
  id: string;
  name: string;
  description?: string;
  nodes: InfraNode[];
  edges: InfraEdge[];
  updatedAt: string;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  nodeId?: string;
  edgeId?: string;
  message: string;
  field?: string;
}

export interface ComponentDefinition {
  type: ComponentType;
  label: string;
  category: ComponentCategory;
  description: string;
  defaultConfig: ComponentConfig;
  allowedTargets: ComponentType[];
  maxIncoming?: number;
  maxOutgoing?: number;
}
