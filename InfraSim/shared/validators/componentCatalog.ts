import type {
  ApiProtocolConfig,
  AppServerConfig,
  BullMqConfig,
  CdnConfig,
  ClientBrowserConfig,
  ComponentConfig,
  ComponentDefinition,
  ComponentType,
  GcpPubSubConfig,
  KafkaClusterConfig,
  LoadBalancerConfig,
  MessageQueueConfig,
  PatternNodeConfig,
  PostgresDbConfig,
  RabbitMqConfig,
  RedisCacheConfig,
  RedisStreamsConfig,
  WorkerServerConfig,
} from '../types';

export const COMPONENT_CATALOG: Record<ComponentType, ComponentDefinition> = {
  client_browser: {
    type: 'client_browser',
    label: 'Client / Browser',
    category: 'Networking',
    description: 'End-user traffic origin (Web Browser, Mobile App, or API Client). Connect to CDN, Load Balancer, or App Server.',
    defaultConfig: {
      clientType: 'web_browser',
      concurrentUsers: 1000,
    } satisfies ClientBrowserConfig,
    allowedTargets: ['cdn', 'load_balancer', 'api_protocol', 'app_server', 'pattern_node'],
  },
  cdn: {
    type: 'cdn',
    label: 'CDN',
    category: 'Networking',
    description: 'Edge content delivery network that caches static assets and reduces origin load.',
    defaultConfig: {
      cacheHitRatio: 0.75,
      bandwidthGbps: 10,
      cacheTtlSec: 3600,
      geoDistribution: 'global_edge',
    } satisfies CdnConfig,
    allowedTargets: ['load_balancer', 'app_server', 'api_protocol', 'pattern_node'],
  },
  load_balancer: {
    type: 'load_balancer',
    label: 'Load Balancer',
    category: 'Networking',
    description: 'Distributes incoming requests across healthy application server instances.',
    defaultConfig: {
      algorithm: 'round_robin',
      maxConnections: 10000,
      healthCheckIntervalSec: 10,
      healthCheckEnabled: true,
      timeoutMs: 3000,
      instances: 2,
    } satisfies LoadBalancerConfig,
    allowedTargets: ['app_server', 'load_balancer', 'api_protocol', 'pattern_node'],
  },
  app_server: {
    type: 'app_server',
    label: 'Application Server',
    category: 'Compute',
    description: 'Processes business logic, communicates with caches, databases, and queues.',
    defaultConfig: {
      instanceType: 'medium',
      cpuCores: 4,
      ramGb: 8,
      maxConcurrentRequests: 250,
      processingTimeMs: 25,
      maxRps: 600,
      replicas: 2,
      autoScalingEnabled: false,
      minReplicas: 2,
      maxReplicas: 8,
      cpuScalingThreshold: 70,
      scaleDownThreshold: 30,
      scalingCooldownSec: 15,
    } satisfies AppServerConfig,
    allowedTargets: [
      'redis_cache',
      'postgres_db',
      'message_queue',
      'kafka_cluster',
      'rabbitmq_broker',
      'gcp_pubsub',
      'bullmq_queue',
      'redis_streams',
      'api_protocol',
      'pattern_node',
      'app_server',
    ],
  },
  redis_cache: {
    type: 'redis_cache',
    label: 'Redis Cache',
    category: 'Caching',
    description: 'In-memory key-value store. Cache hits return fast; misses forward to database.',
    defaultConfig: {
      instanceSize: 'cache.t3.small',
      memorySizeGb: 4,
      cacheHitRatio: 0.8,
      ttlSec: 300,
      maxConnections: 5000,
    } satisfies RedisCacheConfig,
    allowedTargets: ['postgres_db'],
  },
  postgres_db: {
    type: 'postgres_db',
    label: 'PostgreSQL DB',
    category: 'Storage',
    description: 'Relational database supporting primary writes and optional read replicas.',
    defaultConfig: {
      instanceSize: 'db.m6i.large',
      cpuCores: 4,
      ramGb: 16,
      maxConnections: 200,
      maxQps: 1500,
      storageCapacityGb: 100,
      readWriteRatio: 0.8,
      readReplicas: 1,
    } satisfies PostgresDbConfig,
    allowedTargets: [],
  },
  message_queue: {
    type: 'message_queue',
    label: 'Message Queue',
    category: 'Messaging',
    description: 'Decouples asynchronous background jobs with buffering, retries, and DLQ.',
    defaultConfig: {
      queueType: 'standard',
      maxQueueSize: 50000,
      messageProcessingRate: 1000,
      workers: 2,
      retryLimit: 3,
      dlqEnabled: true,
    } satisfies MessageQueueConfig,
    allowedTargets: ['worker_server'],
  },
  worker_server: {
    type: 'worker_server',
    label: 'Worker Server',
    category: 'Infrastructure',
    description: 'Consumes queued messages and executes background processing jobs.',
    defaultConfig: {
      cpuCores: 2,
      ramGb: 4,
      processingTimeMs: 40,
      workers: 4,
      maxConcurrentJobs: 100,
    } satisfies WorkerServerConfig,
    allowedTargets: ['postgres_db', 'redis_cache'],
  },
  api_protocol: {
    type: 'api_protocol',
    label: 'API / Protocol Gateway',
    category: 'Networking',
    description: 'Models REST, gRPC, GraphQL, WebSockets, SSE, or HTTP Long Polling behavior.',
    defaultConfig: {
      protocol: 'rest',
      requestPayloadKb: 4,
      responsePayloadKb: 12,
      serialization: 'json',
      connectionReuse: true,
      networkLatencyMs: 8,
      timeoutMs: 3000,
      maxConcurrentConnections: 5000,
      compressionEnabled: true,
      streamingEnabled: false,
      httpKeepAlive: true,
      grpcMode: 'unary',
      http2Multiplexing: true,
      messageFrequencyPerSec: 10,
      heartbeatIntervalSec: 30,
    } satisfies ApiProtocolConfig,
    allowedTargets: [
      'load_balancer',
      'app_server',
      'pattern_node',
      'redis_cache',
      'postgres_db',
    ],
  },
  kafka_cluster: {
    type: 'kafka_cluster',
    label: 'Apache Kafka',
    category: 'Messaging',
    description: 'Partitioned distributed event log with consumer groups, replication, and lag tracking.',
    defaultConfig: {
      brokers: 3,
      topics: 4,
      partitions: 12,
      replicationFactor: 2,
      producerThroughputRps: 5000,
      consumerGroups: 2,
      consumers: 6,
      retentionHours: 168,
      batchSize: 64,
      ackMode: '1',
      consumerProcessingTimeMs: 12,
      maxPollRecords: 500,
    } satisfies KafkaClusterConfig,
    allowedTargets: ['worker_server', 'app_server', 'postgres_db'],
  },
  rabbitmq_broker: {
    type: 'rabbitmq_broker',
    label: 'RabbitMQ',
    category: 'Messaging',
    description: 'AMQP message broker with exchanges, prefetch, acknowledgements, and dead-letter queues.',
    defaultConfig: {
      exchangeType: 'topic',
      queueCount: 4,
      consumers: 4,
      prefetchCount: 50,
      ackRequired: true,
      durableQueues: true,
      deadLetterExchange: true,
      messageTtlSec: 3600,
    } satisfies RabbitMqConfig,
    allowedTargets: ['worker_server', 'app_server'],
  },
  gcp_pubsub: {
    type: 'gcp_pubsub',
    label: 'Google Cloud Pub/Sub',
    category: 'Messaging',
    description: 'Managed GCP pub/sub service with push/pull subscriptions, ack deadlines, and DLT.',
    defaultConfig: {
      topics: 2,
      subscriptions: 3,
      publishers: 4,
      subscribers: 6,
      ackDeadlineSec: 30,
      retentionHours: 168,
      deliveryMode: 'pull',
      retryMinBackoffSec: 10,
      deadLetterTopic: true,
    } satisfies GcpPubSubConfig,
    allowedTargets: ['worker_server', 'app_server'],
  },
  bullmq_queue: {
    type: 'bullmq_queue',
    label: 'BullMQ (Redis Jobs)',
    category: 'Messaging',
    description: 'Redis-backed job queue with worker concurrency, delayed jobs, priorities, and backoff retries.',
    defaultConfig: {
      redisConnectionName: 'redis-primary',
      queueName: 'default-jobs',
      workers: 4,
      workerConcurrency: 10,
      retryAttempts: 3,
      backoffStrategy: 'exponential',
      jobPriorityEnabled: false,
      delayedJobsRatio: 0.1,
      jobTimeoutMs: 5000,
      repeatableJobsPerSec: 0,
    } satisfies BullMqConfig,
    allowedTargets: ['worker_server', 'redis_cache', 'postgres_db'],
  },
  redis_streams: {
    type: 'redis_streams',
    label: 'Redis Streams',
    category: 'Messaging',
    description: 'Append-only Redis stream with consumer groups, pending entry lists (PEL), and acks.',
    defaultConfig: {
      streamName: 'events:stream',
      consumerGroups: 2,
      consumers: 4,
      batchSize: 32,
      pendingEntryLimit: 2000,
      retentionMaxLen: 100000,
    } satisfies RedisStreamsConfig,
    allowedTargets: ['worker_server', 'app_server'],
  },
  pattern_node: {
    type: 'pattern_node',
    label: 'Architecture Pattern',
    category: 'Infrastructure',
    description: 'Resilience, Data, or Integration pattern (Circuit Breaker, Retry, Rate Limiter, CQRS, Sharding).',
    defaultConfig: {
      patternKind: 'circuit_breaker',
      category: 'Resilience',
      failureThresholdPercent: 35,
      openDurationSec: 5,
      maxAttempts: 3,
      initialDelayMs: 50,
      exponentialMultiplier: 2,
      jitterEnabled: true,
      rateLimitRps: 1500,
      burstCapacity: 300,
      rateLimiterAlgorithm: 'token_bucket',
      shardCount: 4,
      maxConcurrentIsolations: 200,
      readReplicaBoost: 1.8,
    } satisfies PatternNodeConfig,
    allowedTargets: [
      'load_balancer',
      'app_server',
      'redis_cache',
      'postgres_db',
      'kafka_cluster',
      'rabbitmq_broker',
      'gcp_pubsub',
      'bullmq_queue',
      'redis_streams',
      'worker_server',
    ],
  },
};

export function cloneDefaultConfig(type: ComponentType): ComponentConfig {
  return JSON.parse(JSON.stringify(COMPONENT_CATALOG[type].defaultConfig)) as ComponentConfig;
}

export function calculateNodeCapacityRps(type: ComponentType, config: ComponentConfig): number {
  switch (type) {
    case 'client_browser': {
      const c = config as ClientBrowserConfig;
      return Math.max(1000, c.concurrentUsers * 10);
    }
    case 'cdn': {
      const c = config as CdnConfig;
      return Math.round(c.bandwidthGbps * 2500);
    }
    case 'load_balancer': {
      const c = config as LoadBalancerConfig;
      return Math.round(c.maxConnections * c.instances * 0.8);
    }
    case 'app_server': {
      const c = config as AppServerConfig;
      return Math.round(c.maxRps * c.replicas);
    }
    case 'redis_cache': {
      const c = config as RedisCacheConfig;
      return Math.round(c.maxConnections * 4);
    }
    case 'postgres_db': {
      const c = config as PostgresDbConfig;
      // Read replicas scale read capacity
      const readFraction = c.readWriteRatio;
      const writeFraction = 1 - readFraction;
      const effectiveMultiplier = readFraction * (1 + c.readReplicas * 0.85) + writeFraction;
      return Math.round(c.maxQps * effectiveMultiplier);
    }
    case 'message_queue': {
      const c = config as MessageQueueConfig;
      return Math.round(c.messageProcessingRate * Math.max(1, c.workers * 0.5));
    }
    case 'worker_server': {
      const c = config as WorkerServerConfig;
      const perWorkerRps = 1000 / Math.max(1, c.processingTimeMs);
      return Math.round(perWorkerRps * c.workers * 10);
    }
    case 'api_protocol': {
      const c = config as ApiProtocolConfig;
      const muxBonus = c.protocol === 'grpc' && c.http2Multiplexing ? 1.6 : 1;
      return Math.round(c.maxConcurrentConnections * 2 * muxBonus);
    }
    case 'kafka_cluster': {
      const c = config as KafkaClusterConfig;
      return Math.round(Math.min(c.producerThroughputRps, c.partitions * 800 * c.brokers));
    }
    case 'rabbitmq_broker': {
      const c = config as RabbitMqConfig;
      return Math.round(c.consumers * c.prefetchCount * 15);
    }
    case 'gcp_pubsub': {
      const c = config as GcpPubSubConfig;
      return Math.round(c.subscribers * 1200);
    }
    case 'bullmq_queue': {
      const c = config as BullMqConfig;
      return Math.round(c.workers * c.workerConcurrency * 40);
    }
    case 'redis_streams': {
      const c = config as RedisStreamsConfig;
      return Math.round(c.consumers * c.batchSize * 100);
    }
    case 'pattern_node': {
      const c = config as PatternNodeConfig;
      if (c.patternKind === 'rate_limiter') return c.rateLimitRps ?? 1500;
      return 5000;
    }
  }
}
