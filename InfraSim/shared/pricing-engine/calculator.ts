import type {
  ApiProtocolConfig,
  AppServerConfig,
  ArchitectureCostEstimate,
  BullMqConfig,
  CdnConfig,
  ComponentConfig,
  ComponentType,
  GcpPubSubConfig,
  InfraNode,
  KafkaClusterConfig,
  LoadBalancerConfig,
  MessageQueueConfig,
  NodeCostBreakdown,
  PatternNodeConfig,
  PostgresDbConfig,
  PricingProfile,
  RabbitMqConfig,
  RedisCacheConfig,
  RedisStreamsConfig,
  WorkerServerConfig,
} from '../types';
import { DEFAULT_PRICING_PROFILES } from './profiles';

export function calculateNodeMonthlyCost(
  type: ComponentType,
  config: ComponentConfig,
  profile: PricingProfile = DEFAULT_PRICING_PROFILES.generic
): { monthlyCost: number; details: string } {
  const r = profile.rates;

  switch (type) {
    case 'client_browser':
      return {
        monthlyCost: 0,
        details: 'External client traffic origin ($0 cloud cost)',
      };
    case 'load_balancer': {
      const c = config as LoadBalancerConfig;
      const cost = c.instances * r.loadBalancerPerInstanceMonthly;
      return {
        monthlyCost: round2(cost),
        details: `${c.instances} instance(s) × $${r.loadBalancerPerInstanceMonthly}/mo`,
      };
    }
    case 'app_server': {
      const c = config as AppServerConfig;
      const perReplica =
        c.cpuCores * r.appServerPerCoreMonthly + c.ramGb * r.appServerPerGbRamMonthly;
      const cost = perReplica * c.replicas;
      return {
        monthlyCost: round2(cost),
        details: `${c.replicas} replica(s) × (${c.cpuCores} vCPU, ${c.ramGb} GB RAM)`,
      };
    }
    case 'redis_cache': {
      const c = config as RedisCacheConfig;
      const cost = c.memorySizeGb * r.redisPerGbMonthly;
      return {
        monthlyCost: round2(cost),
        details: `${c.memorySizeGb} GB memory × $${r.redisPerGbMonthly}/GB`,
      };
    }
    case 'postgres_db': {
      const c = config as PostgresDbConfig;
      const primaryCompute =
        c.cpuCores * r.postgresPerCoreMonthly + c.ramGb * r.postgresPerGbRamMonthly;
      const replicaCompute = primaryCompute * c.readReplicas * r.postgresReadReplicaMultiplier;
      const storage = c.storageCapacityGb * (1 + c.readReplicas) * r.postgresPerGbStorageMonthly;
      const cost = primaryCompute + replicaCompute + storage;
      return {
        monthlyCost: round2(cost),
        details: `Primary (${c.cpuCores} vCPU, ${c.ramGb} GB) + ${c.readReplicas} replica(s) + ${c.storageCapacityGb} GB storage`,
      };
    }
    case 'message_queue': {
      const c = config as MessageQueueConfig;
      const tierMultiplier = c.queueType === 'kafka_topic' ? 2.5 : c.queueType === 'fifo' ? 1.3 : 1;
      const cost = r.messageQueueBaseMonthly * tierMultiplier + c.workers * 4;
      return {
        monthlyCost: round2(cost),
        details: `${c.queueType} queue + ${c.workers} consumer worker(s)`,
      };
    }
    case 'worker_server': {
      const c = config as WorkerServerConfig;
      const cost =
        (c.cpuCores * r.workerPerCoreMonthly + c.ramGb * r.workerPerGbRamMonthly) *
        Math.max(1, Math.ceil(c.workers / 2));
      return {
        monthlyCost: round2(cost),
        details: `${c.workers} workers (${c.cpuCores} vCPU, ${c.ramGb} GB RAM)`,
      };
    }
    case 'cdn': {
      const c = config as CdnConfig;
      const geoMultiplier =
        c.geoDistribution === 'global_edge' ? 1.5 : c.geoDistribution === 'multi_region' ? 1.2 : 1;
      const cost = (r.cdnBaseMonthly + c.bandwidthGbps * r.cdnPerGbpsMonthly) * geoMultiplier;
      return {
        monthlyCost: round2(cost),
        details: `${c.bandwidthGbps} Gbps (${c.geoDistribution.replace('_', ' ')})`,
      };
    }
    case 'api_protocol': {
      const c = config as ApiProtocolConfig;
      const cost = c.protocol === 'websocket' ? 35 : c.protocol === 'grpc' ? 24 : 18;
      return {
        monthlyCost: round2(cost),
        details: `${c.protocol.toUpperCase()} (${c.serialization}) gateway`,
      };
    }
    case 'kafka_cluster': {
      const c = config as KafkaClusterConfig;
      const cost = c.brokers * (65 + c.partitions * 2.5) * Math.max(1, c.replicationFactor * 0.5);
      return {
        monthlyCost: round2(cost),
        details: `${c.brokers} broker(s), ${c.partitions} partitions, RF=${c.replicationFactor}`,
      };
    }
    case 'rabbitmq_broker': {
      const c = config as RabbitMqConfig;
      const cost = 45 + c.queueCount * 4 + c.consumers * 5;
      return {
        monthlyCost: round2(cost),
        details: `${c.exchangeType} exchange, ${c.queueCount} queues, ${c.consumers} consumers`,
      };
    }
    case 'gcp_pubsub': {
      const c = config as GcpPubSubConfig;
      const cost = c.topics * 12 + c.subscriptions * 8 + c.subscribers * 4;
      return {
        monthlyCost: round2(cost),
        details: `Managed Pub/Sub (${c.topics} topics, ${c.subscriptions} subs)`,
      };
    }
    case 'bullmq_queue': {
      const c = config as BullMqConfig;
      const cost = r.redisPerGbMonthly * 2 + c.workers * 8;
      return {
        monthlyCost: round2(cost),
        details: `Redis-backed BullMQ (${c.workers} workers × ${c.workerConcurrency} conc.)`,
      };
    }
    case 'redis_streams': {
      const c = config as RedisStreamsConfig;
      const cost = r.redisPerGbMonthly * 3 + c.consumers * 6;
      return {
        monthlyCost: round2(cost),
        details: `Redis Streams (${c.consumerGroups} groups, ${c.consumers} consumers)`,
      };
    }
    case 'pattern_node': {
      const c = config as PatternNodeConfig;
      const cost = c.patternKind === 'db_sharding' ? (c.shardCount ?? 4) * 45 : 0;
      return {
        monthlyCost: round2(cost),
        details: `${c.patternKind.replace(/_/g, ' ')} (${c.category})`,
      };
    }
  }
}

export function calculateArchitectureCost(
  nodes: InfraNode[],
  profile: PricingProfile = DEFAULT_PRICING_PROFILES.generic,
  avgRps = 0,
  avgPayloadKb = 12,
  successfulRps?: number
): ArchitectureCostEstimate {
  const nodeCosts: NodeCostBreakdown[] = [];
  let computeMonthlyUsd = 0;
  let databaseMonthlyUsd = 0;
  let cachingMonthlyUsd = 0;
  let networkingMonthlyUsd = 0;
  let messagingMonthlyUsd = 0;
  let storageMonthlyUsd = 0;

  for (const node of nodes) {
    const { monthlyCost, details } = calculateNodeMonthlyCost(
      node.data.type,
      node.data.config,
      profile
    );
    nodeCosts.push({
      nodeId: node.id,
      nodeName: node.data.name,
      nodeType: node.data.type,
      monthlyCostUsd: monthlyCost,
      annualCostUsd: round2(monthlyCost * 12),
      details,
    });

    switch (node.data.type) {
      case 'app_server':
      case 'worker_server':
        computeMonthlyUsd += monthlyCost;
        break;
      case 'postgres_db': {
        const db = node.data.config as PostgresDbConfig;
        const stor = db.storageCapacityGb * (1 + db.readReplicas) * profile.rates.postgresPerGbStorageMonthly;
        storageMonthlyUsd += stor;
        databaseMonthlyUsd += Math.max(0, monthlyCost - stor);
        break;
      }
      case 'redis_cache':
        cachingMonthlyUsd += monthlyCost;
        break;
      case 'client_browser':
      case 'load_balancer':
      case 'cdn':
      case 'api_protocol':
        networkingMonthlyUsd += monthlyCost;
        break;
      case 'message_queue':
      case 'kafka_cluster':
      case 'rabbitmq_broker':
      case 'gcp_pubsub':
      case 'bullmq_queue':
      case 'redis_streams':
        messagingMonthlyUsd += monthlyCost;
        break;
      case 'pattern_node':
        computeMonthlyUsd += monthlyCost;
        break;
    }
  }

  // Monthly data transfer estimate based on avgRps * avgPayloadKb * seconds_in_month
  const secondsPerMonth = 30 * 24 * 3600;
  const totalGbPerMonth = (avgRps * avgPayloadKb * secondsPerMonth) / (1024 * 1024);
  const estimatedDataTransferMonthlyUsd = round2(
    totalGbPerMonth * profile.rates.dataTransferPerGbUsd
  );

  const totalMonthlyUsd = round2(
    computeMonthlyUsd +
      databaseMonthlyUsd +
      cachingMonthlyUsd +
      networkingMonthlyUsd +
      messagingMonthlyUsd +
      storageMonthlyUsd +
      estimatedDataTransferMonthlyUsd
  );

  const monthlyRequests = avgRps * secondsPerMonth;
  const monthlySuccessfulRequests = (successfulRps ?? avgRps) * secondsPerMonth;

  return {
    profileId: profile.id,
    profileName: profile.name,
    profileVersion: profile.version,
    isIllustrative: true,
    nodeCosts,
    computeMonthlyUsd: round2(computeMonthlyUsd),
    databaseMonthlyUsd: round2(databaseMonthlyUsd),
    cachingMonthlyUsd: round2(cachingMonthlyUsd),
    networkingMonthlyUsd: round2(networkingMonthlyUsd),
    messagingMonthlyUsd: round2(messagingMonthlyUsd),
    storageMonthlyUsd: round2(storageMonthlyUsd),
    estimatedDataTransferMonthlyUsd,
    totalMonthlyUsd,
    totalAnnualUsd: round2(totalMonthlyUsd * 12),
    costPerMillionRequestsUsd:
      monthlyRequests > 0 ? round4((totalMonthlyUsd / monthlyRequests) * 1_000_000) : null,
    costPerSuccessfulRequestUsd:
      monthlySuccessfulRequests > 0 ? round6(totalMonthlyUsd / monthlySuccessfulRequests) : null,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round6(n: number): number {
  return Math.round(n * 1000000) / 1000000;
}
