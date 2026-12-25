import type {
  BullMqConfig,
  GcpPubSubConfig,
  KafkaClusterConfig,
  NodeHealthStatus,
  RabbitMqConfig,
  RedisStreamsConfig,
} from '../types';

export interface MessagingStepOutput {
  processedRps: number;
  droppedRps: number;
  newQueueDepth: number;
  avgLatencyMs: number;
  cpuUtilization: number;
  memoryUtilization: number;
  healthStatus: NodeHealthStatus;
}

export function simulateKafka(
  cfg: KafkaClusterConfig,
  incomingRps: number,
  currentBacklog: number,
  extraLatencyMs: number,
  hotKeySkew = 0
): MessagingStepOutput {
  // Batching improves producer efficiency; ack=all adds replication round-trip
  const ackMultiplier = cfg.ackMode === 'all' ? 0.78 : cfg.ackMode === '1' ? 0.92 : 1.0;
  const ackLatency = cfg.ackMode === 'all' ? 7 : cfg.ackMode === '1' ? 3 : 1;
  // Hot-key skew concentrates traffic onto fewer partitions, limiting parallelism
  const skewFactor = 1 - Math.min(0.8, Math.max(0, hotKeySkew)) * 0.65;
  const brokerCap = cfg.brokers * cfg.partitions * 650 * ackMultiplier * skewFactor;
  const producerCap = Math.min(cfg.producerThroughputRps, brokerCap);

  const effectiveConsumers = Math.min(cfg.consumers, cfg.partitions * cfg.consumerGroups);
  const consumerCap = Math.max(
    10,
    effectiveConsumers *
      (1000 / Math.max(1, cfg.consumerProcessingTimeMs)) *
      Math.min(4, cfg.batchSize / 32) *
      skewFactor
  );

  const accepted = Math.min(incomingRps, producerCap);
  const overflow = Math.max(0, incomingRps - producerCap);
  const totalAvailable = currentBacklog + accepted;
  const consumed = Math.min(totalAvailable, consumerCap);
  const newQueueDepth = Math.max(0, totalAvailable - consumed);

  const loadRatio = incomingRps / Math.max(1, Math.min(producerCap, consumerCap));
  const avgLatencyMs = ackLatency + cfg.consumerProcessingTimeMs * (1 + Math.min(2, loadRatio * 0.4)) + extraLatencyMs;
  const cpuUtilization = Math.min(100, loadRatio * 68);
  const memoryUtilization = Math.min(100, 25 + Math.min(70, (newQueueDepth / 50000) * 70));

  return {
    processedRps: consumed,
    droppedRps: overflow,
    newQueueDepth,
    avgLatencyMs,
    cpuUtilization,
    memoryUtilization,
    healthStatus: overflow > 0 ? 'overloaded' : newQueueDepth > 10000 ? 'degraded' : 'healthy',
  };
}

export function simulateRabbitMq(
  cfg: RabbitMqConfig,
  incomingRps: number,
  currentBacklog: number,
  extraLatencyMs: number
): MessagingStepOutput {
  const routingOverheadMs = cfg.exchangeType === 'headers' ? 4 : cfg.exchangeType === 'topic' ? 2 : 1;
  const ackPenalty = cfg.ackRequired ? 0.85 : 1.0;
  const durablePenalty = cfg.durableQueues ? 0.88 : 1.0;
  const fanoutMultiplier = cfg.exchangeType === 'fanout' ? Math.max(1, cfg.queueCount * 0.5) : 1;

  const consumerCap = Math.max(10, cfg.consumers * cfg.prefetchCount * 15 * ackPenalty * durablePenalty);
  const maxQueue = cfg.queueCount * 25000;
  const totalIn = currentBacklog + incomingRps * fanoutMultiplier;
  const overflow = Math.max(0, totalIn - maxQueue);
  const accepted = Math.min(totalIn, maxQueue);
  const consumed = Math.min(accepted, consumerCap);
  const newQueueDepth = Math.max(0, accepted - consumed);

  const loadRatio = (incomingRps * fanoutMultiplier) / consumerCap;
  const avgLatencyMs = 3 + routingOverheadMs + loadRatio * 8 + extraLatencyMs;

  return {
    processedRps: consumed / fanoutMultiplier,
    droppedRps: overflow / fanoutMultiplier,
    newQueueDepth,
    avgLatencyMs,
    cpuUtilization: Math.min(100, loadRatio * 75),
    memoryUtilization: Math.min(100, 25 + (newQueueDepth / maxQueue) * 75),
    healthStatus: overflow > 0 ? 'overloaded' : loadRatio > 0.85 ? 'degraded' : 'healthy',
  };
}

export function simulateGcpPubSub(
  cfg: GcpPubSubConfig,
  incomingRps: number,
  currentBacklog: number,
  extraLatencyMs: number
): MessagingStepOutput {
  // Managed Pub/Sub scales publish side; subscriber delivery depends on subscriber count and push/pull
  const deliveryOverhead = cfg.deliveryMode === 'push' ? 14 : 9;
  const subscriberCap = Math.max(20, cfg.subscribers * 1200);
  const totalIn = currentBacklog + incomingRps;
  const consumed = Math.min(totalIn, subscriberCap);
  const newQueueDepth = Math.max(0, totalIn - consumed);

  const loadRatio = incomingRps / subscriberCap;
  // If backlog grows beyond ackDeadline, redelivery pressure increases latency
  const redeliveryLatency = newQueueDepth > subscriberCap * 2 ? 25 : 0;

  return {
    processedRps: consumed,
    droppedRps: 0, // Managed Pub/Sub buffers up to retention
    newQueueDepth,
    avgLatencyMs: deliveryOverhead + redeliveryLatency + loadRatio * 6 + extraLatencyMs,
    cpuUtilization: Math.min(100, loadRatio * 60),
    memoryUtilization: Math.min(100, 20 + Math.min(75, (newQueueDepth / 100000) * 75)),
    healthStatus: newQueueDepth > subscriberCap * 5 ? 'degraded' : 'healthy',
  };
}

export function simulateBullMq(
  cfg: BullMqConfig,
  incomingRps: number,
  currentBacklog: number,
  extraLatencyMs: number,
  redisCrashed: boolean
): MessagingStepOutput {
  if (redisCrashed) {
    return {
      processedRps: 0,
      droppedRps: incomingRps,
      newQueueDepth: currentBacklog,
      avgLatencyMs: 0,
      cpuUtilization: 0,
      memoryUtilization: 0,
      healthStatus: 'failed',
    };
  }

  const priorityOverhead = cfg.jobPriorityEnabled ? 0.9 : 1.0;
  const workerCap = Math.max(5, cfg.workers * cfg.workerConcurrency * 40 * priorityOverhead);
  const totalDemand = incomingRps + cfg.repeatableJobsPerSec;
  const totalIn = currentBacklog + totalDemand;
  const consumed = Math.min(totalIn, workerCap);
  const newQueueDepth = Math.max(0, totalIn - consumed);

  const loadRatio = totalDemand / workerCap;
  const delayPenalty = cfg.delayedJobsRatio * 12;

  return {
    processedRps: consumed,
    droppedRps: 0,
    newQueueDepth,
    avgLatencyMs: 4 + delayPenalty + loadRatio * 10 + extraLatencyMs,
    cpuUtilization: Math.min(100, loadRatio * 80),
    memoryUtilization: Math.min(100, 30 + Math.min(65, (newQueueDepth / 40000) * 65)),
    healthStatus: newQueueDepth > workerCap * 4 ? 'overloaded' : loadRatio > 0.85 ? 'degraded' : 'healthy',
  };
}

export function simulateRedisStreams(
  cfg: RedisStreamsConfig,
  incomingRps: number,
  currentBacklog: number,
  extraLatencyMs: number
): MessagingStepOutput {
  const consumerCap = Math.max(10, cfg.consumers * cfg.batchSize * 100);
  const maxQueue = Math.max(1000, cfg.retentionMaxLen);
  const totalIn = currentBacklog + incomingRps;
  const overflow = Math.max(0, totalIn - maxQueue);
  const accepted = Math.min(totalIn, maxQueue);
  const consumed = Math.min(accepted, consumerCap);
  const newQueueDepth = Math.max(0, accepted - consumed);

  const pelPressure = newQueueDepth > cfg.pendingEntryLimit;
  const loadRatio = incomingRps / consumerCap;

  return {
    processedRps: consumed,
    droppedRps: overflow,
    newQueueDepth,
    avgLatencyMs: 2 + loadRatio * 5 + (pelPressure ? 10 : 0) + extraLatencyMs,
    cpuUtilization: Math.min(100, loadRatio * 65),
    memoryUtilization: Math.min(100, 25 + (newQueueDepth / maxQueue) * 75),
    healthStatus: overflow > 0 ? 'overloaded' : pelPressure ? 'degraded' : 'healthy',
  };
}
