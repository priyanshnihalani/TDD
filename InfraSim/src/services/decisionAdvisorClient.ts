import type {
  DecisionAdvisorRecommendation,
  DecisionAdvisorResponse,
  InfraEdge,
  InfraNode,
  SimulationResult,
  TrafficProfile,
} from '@shared/types';

export async function requestDecisionAdvisor(payload: {
  question: string;
  architectureName: string;
  nodes: InfraNode[];
  edges: InfraEdge[];
  trafficProfile: TrafficProfile;
  simulationResult?: SimulationResult | null;
}): Promise<DecisionAdvisorResponse> {
  try {
    const res = await fetch('/api/ai-reviewer/decision-advisor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return (await res.json()) as DecisionAdvisorResponse;
    }
  } catch {
    // Fall back to deterministic grounded advisor
  }

  return buildDeterministicDecisionAdvice(payload);
}

export function buildDeterministicDecisionAdvice(payload: {
  question: string;
  architectureName: string;
  nodes: InfraNode[];
  trafficProfile: TrafficProfile;
  simulationResult?: SimulationResult | null;
}): DecisionAdvisorResponse {
  const q = payload.question.toLowerCase();
  const rps = payload.trafficProfile.requestsPerSecond;
  const readRatio = payload.trafficProfile.readWriteRatio;
  const hasRedis = payload.nodes.some((n) => n.data.type === 'redis_cache');
  const recommendations: DecisionAdvisorRecommendation[] = [];

  if (q.includes('kafka') || q.includes('bullmq') || q.includes('rabbitmq') || q.includes('pub/sub')) {
    const highThroughput = rps >= 2500;
    recommendations.push({
      currentProblem: `Evaluating messaging/streaming engine for ${rps} base RPS (${payload.trafficProfile.pattern})`,
      alternatives: [
        {
          name: 'Apache Kafka',
          advantages: ['Partitioned high throughput', 'Message replay & retention', 'Multiple consumer groups'],
          disadvantages: ['Higher ops complexity', 'Consumer group rebalancing pauses'],
        },
        {
          name: 'BullMQ (Redis)',
          advantages: ['Simple setup if Redis exists', 'Delayed/repeatable jobs & priorities', 'Fine-grained worker concurrency'],
          disadvantages: ['Single Redis memory/HA limits', 'No multi-consumer log replay'],
        },
        {
          name: 'RabbitMQ / GCP Pub/Sub',
          advantages: ['Flexible AMQP routing or zero-ops managed Pub/Sub', 'Built-in DLQ/DLT'],
          disadvantages: ['No long-term log replay (RabbitMQ)', 'Cloud lock-in (Pub/Sub)'],
        },
      ],
      expectedPerformanceImpact: highThroughput
        ? `At ${rps} RPS, Kafka partitioning scales horizontally with lower backpressure risk.`
        : `At ${rps} RPS, BullMQ or RabbitMQ handles job dispatch with lower operational overhead.`,
      operationalComplexity: highThroughput ? 'High' : 'Low',
      costImplications: highThroughput
        ? 'Kafka 3-broker cluster ~$240+/mo vs BullMQ ~$44/mo.'
        : 'BullMQ reuses Redis (~$44/mo) vs Kafka (~$240+/mo).',
      recommendedApproach: highThroughput
        ? 'Use Apache Kafka (or Google Cloud Pub/Sub for managed ops) due to high sustained throughput.'
        : 'Use BullMQ for background jobs or RabbitMQ if complex topic routing is needed.',
      changeConditions:
        'Switch to Kafka if throughput exceeds 2,500+ msg/s, you need event replay, or multiple independent consumer groups.',
      missingAssumptions: ['Message retention requirements and strict ordering guarantees.'],
    });
  } else if (q.includes('grpc') || q.includes('rest')) {
    recommendations.push({
      currentProblem: `Evaluating REST vs gRPC for ${rps} RPS with ${payload.trafficProfile.avgPayloadKb} KB avg payload`,
      alternatives: [
        {
          name: 'REST (HTTP Keep-Alive + JSON)',
          advantages: ['Universal browser support', 'Simple debugging & CDN caching'],
          disadvantages: ['Larger JSON serialization overhead at high RPS'],
        },
        {
          name: 'gRPC (HTTP/2 + Protobuf)',
          advantages: ['Compact binary Protobuf', 'HTTP/2 multiplexing & streaming'],
          disadvantages: ['Requires gRPC-Web proxy for browsers', 'Stricter schema evolution'],
        },
      ],
      expectedPerformanceImpact:
        payload.trafficProfile.avgPayloadKb >= 8 || rps >= 1500
          ? 'gRPC reduces serialization latency and connection contention under higher payload/RPS.'
          : 'For small payloads and moderate RPS, REST with HTTP keep-alive performs comparably.',
      operationalComplexity: 'Medium',
      costImplications: 'Gateway cost difference is minor (~$6/mo); gRPC can reduce App Server CPU.',
      recommendedApproach:
        'Use REST at the public edge and gRPC for internal service-to-service communication.',
      changeConditions:
        'Keep REST everywhere if clients are primarily browsers and internal hop count is low.',
      missingAssumptions: ['Internal vs external client mix and team Protobuf tooling familiarity.'],
    });
  } else {
    recommendations.push({
      currentProblem: `Evaluating caching & scaling for ${rps} RPS (${Math.round(readRatio * 100)}% reads)`,
      alternatives: [
        {
          name: 'Redis Cache-Aside',
          advantages: ['Offloads 75–90% of read queries', 'Sub-2ms read latency'],
          disadvantages: ['Cache invalidation complexity', 'Memory cost'],
        },
        {
          name: 'Database Sharding / Read Replicas',
          advantages: ['Scales write throughput (sharding) and read throughput (replicas)'],
          disadvantages: ['Cross-shard joins & operational complexity'],
        },
      ],
      expectedPerformanceImpact:
        readRatio >= 0.65 && !hasRedis
          ? 'Adding Redis Cache will cut DB QPS by ~70–85% immediately.'
          : 'Read replicas or sharding are more impactful when write ratio exceeds 40%.',
      operationalComplexity: readRatio >= 0.65 ? 'Low' : 'High',
      costImplications: 'Redis 4 GB ~$56/mo vs DB Sharding ~$180+/mo.',
      recommendedApproach:
        readRatio >= 0.65 && !hasRedis
          ? 'Introduce Redis Cache first before attempting database sharding.'
          : 'Use Read/Write Splitting or DB Sharding if write QPS saturates PostgreSQL primary.',
      changeConditions:
        'If write ratio exceeds 50% and primary DB CPU > 85%, prioritize sharding or async write buffering.',
      missingAssumptions: ['Working-set data size in GB and consistency tolerance.'],
    });
  }

  return {
    question: payload.question,
    architectureName: payload.architectureName,
    recommendations,
    source: 'deterministic_advisor',
    generatedAt: new Date().toISOString(),
  };
}
