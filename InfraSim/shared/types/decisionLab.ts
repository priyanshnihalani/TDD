export type ProtocolType =
  | 'rest'
  | 'grpc'
  | 'graphql'
  | 'websocket'
  | 'sse'
  | 'long_polling';

export type GrpcMode = 'unary' | 'server_streaming' | 'client_streaming' | 'bidirectional_streaming';

export type SerializationFormat = 'json' | 'protobuf' | 'msgpack' | 'text';

export interface ApiProtocolConfig {
  protocol: ProtocolType;
  requestPayloadKb: number;
  responsePayloadKb: number;
  serialization: SerializationFormat;
  connectionReuse: boolean;
  networkLatencyMs: number;
  timeoutMs: number;
  maxConcurrentConnections: number;
  compressionEnabled: boolean;
  streamingEnabled: boolean;
  // gRPC-specific
  grpcMode?: GrpcMode;
  http2Multiplexing?: boolean;
  // REST-specific
  httpKeepAlive?: boolean;
  // WebSocket-specific
  messageFrequencyPerSec?: number;
  heartbeatIntervalSec?: number;
}

export interface KafkaClusterConfig {
  brokers: number;
  topics: number;
  partitions: number;
  replicationFactor: number;
  producerThroughputRps: number;
  consumerGroups: number;
  consumers: number;
  retentionHours: number;
  batchSize: number;
  ackMode: '0' | '1' | 'all';
  consumerProcessingTimeMs: number;
  maxPollRecords: number;
}

export interface RabbitMqConfig {
  exchangeType: 'direct' | 'fanout' | 'topic' | 'headers';
  queueCount: number;
  consumers: number;
  prefetchCount: number;
  ackRequired: boolean;
  durableQueues: boolean;
  deadLetterExchange: boolean;
  messageTtlSec: number;
}

export interface GcpPubSubConfig {
  topics: number;
  subscriptions: number;
  publishers: number;
  subscribers: number;
  ackDeadlineSec: number;
  retentionHours: number;
  deliveryMode: 'pull' | 'push';
  retryMinBackoffSec: number;
  deadLetterTopic: boolean;
}

export interface BullMqConfig {
  redisConnectionName: string;
  queueName: string;
  workers: number;
  workerConcurrency: number;
  retryAttempts: number;
  backoffStrategy: 'exponential' | 'fixed';
  jobPriorityEnabled: boolean;
  delayedJobsRatio: number; // 0 to 1
  jobTimeoutMs: number;
  repeatableJobsPerSec: number;
}

export interface RedisStreamsConfig {
  streamName: string;
  consumerGroups: number;
  consumers: number;
  batchSize: number;
  pendingEntryLimit: number;
  retentionMaxLen: number;
}

export type DistributedPatternKind =
  | 'circuit_breaker'
  | 'retry_backoff'
  | 'timeout'
  | 'bulkhead'
  | 'rate_limiter'
  | 'load_shedding'
  | 'health_checks'
  | 'graceful_degradation'
  | 'cqrs'
  | 'event_sourcing'
  | 'transactional_outbox'
  | 'db_replication'
  | 'db_sharding'
  | 'read_write_splitting'
  | 'saga'
  | 'cache_aside'
  | 'write_through'
  | 'write_behind'
  | 'api_gateway'
  | 'bff'
  | 'service_discovery';

export interface PatternNodeConfig {
  patternKind: DistributedPatternKind;
  category: 'Resilience' | 'Data' | 'Integration';
  // Circuit Breaker
  failureThresholdPercent?: number;
  openDurationSec?: number;
  // Retry
  maxAttempts?: number;
  initialDelayMs?: number;
  exponentialMultiplier?: number;
  jitterEnabled?: boolean;
  // Rate Limiter
  rateLimitRps?: number;
  burstCapacity?: number;
  rateLimiterAlgorithm?: 'token_bucket' | 'leaky_bucket';
  // Sharding / CQRS / Bulkhead
  shardCount?: number;
  maxConcurrentIsolations?: number;
  readReplicaBoost?: number;
}

export interface CommunicationPatternDoc {
  id: string;
  name: string;
  mode: 'Synchronous' | 'Asynchronous' | 'Streaming';
  description: string;
  advantages: string[];
  disadvantages: string[];
  useCases: string[];
  failureScenarios: string[];
  performanceNotes: string;
  operationalComplexity: 'Low' | 'Medium' | 'High';
  diagramFlow: string[];
}

export interface TechnologySwitchPreview {
  sourceNodeId: string;
  sourceName: string;
  fromType: string;
  toType: string;
  preservedEdges: number;
  incompatibleEdges: { edgeId: string; reason: string }[];
  migrationWarnings: string[];
  configAdjustments: string[];
}

export interface DecisionAdvisorRecommendation {
  currentProblem: string;
  alternatives: {
    name: string;
    advantages: string[];
    disadvantages: string[];
  }[];
  expectedPerformanceImpact: string;
  operationalComplexity: 'Low' | 'Medium' | 'High';
  costImplications: string;
  recommendedApproach: string;
  changeConditions: string;
  missingAssumptions: string[];
}

export interface DecisionAdvisorResponse {
  question: string;
  architectureName: string;
  recommendations: DecisionAdvisorRecommendation[];
  source: 'ai' | 'deterministic_advisor';
  generatedAt: string;
}

export interface DecisionReport {
  id: string;
  title: string;
  createdAt: string;
  originalArchitectureName: string;
  alternativeArchitectureName: string;
  changesIntroduced: string[];
  assumptions: string[];
  performanceComparison: {
    metric: string;
    original: string;
    alternative: string;
    delta: string;
  }[];
  costComparison: {
    originalMonthlyUsd: number;
    alternativeMonthlyUsd: number;
    deltaMonthlyUsd: number;
    originalCostPerMillion: number | null;
    alternativeCostPerMillion: number | null;
  };
  failureResilienceComparison: {
    originalSurvived: boolean;
    alternativeSurvived: boolean;
    originalErrorRate: number;
    alternativeErrorRate: number;
  };
  bottlenecksIdentified: string[];
  operationalTradeoffs: string[];
  advisorSummary: string;
}
