import { describe, expect, it } from 'vitest';
import type {
  ApiProtocolConfig,
  BullMqConfig,
  GcpPubSubConfig,
  InfraEdge,
  InfraNode,
  KafkaClusterConfig,
  PatternNodeConfig,
  RabbitMqConfig,
  RedisStreamsConfig,
  TrafficProfile,
} from '../types';
import { cloneDefaultConfig, COMPONENT_CATALOG } from '../validators';
import {
  BloomFilterSim,
  computeKeyChurnPercent,
  evaluateChallenge,
  evaluateConsistentHashing,
  runSimulation,
  simulateApiProtocol,
  simulateBullMq,
  simulateGcpPubSub,
  simulateKafka,
  simulatePatternNode,
  simulateRabbitMq,
  simulateRaftElection,
  simulateRedisStreams,
  simulateTokenBucket,
} from './index';

function makeNode(
  id: string,
  type: InfraNode['data']['type'],
  override?: Record<string, unknown>
): InfraNode {
  const config = { ...cloneDefaultConfig(type), ...(override ?? {}) } as InfraNode['data']['config'];
  return {
    id,
    type,
    position: { x: 0, y: 0 },
    data: {
      id,
      name: `${COMPONENT_CATALOG[type].label} (${id})`,
      type,
      config,
      healthStatus: 'healthy',
      capacityRps: 1000,
      estimatedMonthlyCost: 20,
    },
  };
}

describe('Communication Protocol Models', () => {
  it('models gRPC Protobuf+HTTP/2 lower latency than REST JSON on large payloads', () => {
    const restCfg: ApiProtocolConfig = {
      ...(cloneDefaultConfig('api_protocol') as ApiProtocolConfig),
      protocol: 'rest',
      serialization: 'json',
      requestPayloadKb: 32,
      responsePayloadKb: 64,
    };
    const grpcCfg: ApiProtocolConfig = {
      ...restCfg,
      protocol: 'grpc',
      serialization: 'protobuf',
      http2Multiplexing: true,
    };

    const restOut = simulateApiProtocol(restCfg, 2000, 0);
    const grpcOut = simulateApiProtocol(grpcCfg, 2000, 0);
    expect(grpcOut.avgLatencyMs).toBeLessThan(restOut.avgLatencyMs);
  });

  it('models HTTP Long Polling having higher latency and connection pressure than WebSockets', () => {
    const wsCfg: ApiProtocolConfig = {
      ...(cloneDefaultConfig('api_protocol') as ApiProtocolConfig),
      protocol: 'websocket',
    };
    const lpCfg: ApiProtocolConfig = {
      ...wsCfg,
      protocol: 'long_polling',
    };

    const wsOut = simulateApiProtocol(wsCfg, 3000, 0);
    const lpOut = simulateApiProtocol(lpCfg, 3000, 0);
    expect(lpOut.avgLatencyMs).toBeGreaterThan(wsOut.avgLatencyMs);
    expect(lpOut.connectionPoolUtilization).toBeGreaterThan(wsOut.connectionPoolUtilization);
  });
});

describe('Messaging & Event Streaming Models', () => {
  it('simulates Kafka consumer lag when incoming RPS exceeds consumer capacity', () => {
    const cfg: KafkaClusterConfig = {
      ...(cloneDefaultConfig('kafka_cluster') as KafkaClusterConfig),
      consumers: 2,
      consumerProcessingTimeMs: 20,
      batchSize: 32,
    };
    const out = simulateKafka(cfg, 2000, 0, 0);
    expect(out.newQueueDepth).toBeGreaterThan(0);
  });

  it('simulates RabbitMQ fanout multiplying queue load', () => {
    const directCfg: RabbitMqConfig = {
      ...(cloneDefaultConfig('rabbitmq_broker') as RabbitMqConfig),
      exchangeType: 'direct',
      queueCount: 4,
    };
    const fanoutCfg: RabbitMqConfig = { ...directCfg, exchangeType: 'fanout' };

    const dOut = simulateRabbitMq(directCfg, 1000, 0, 0);
    const fOut = simulateRabbitMq(fanoutCfg, 1000, 0, 0);
    expect(fOut.cpuUtilization).toBeGreaterThan(dOut.cpuUtilization);
  });

  it('simulates BullMQ failing when Redis dependency crashes', () => {
    const cfg = cloneDefaultConfig('bullmq_queue') as BullMqConfig;
    const out = simulateBullMq(cfg, 500, 0, 0, true);
    expect(out.healthStatus).toBe('failed');
    expect(out.processedRps).toBe(0);
    expect(out.droppedRps).toBe(500);
  });

  it('simulates GCP Pub/Sub and Redis Streams backlog growth', () => {
    const pubsub = cloneDefaultConfig('gcp_pubsub') as GcpPubSubConfig;
    const psOut = simulateGcpPubSub({ ...pubsub, subscribers: 1 }, 3000, 0, 0);
    expect(psOut.newQueueDepth).toBeGreaterThan(0);

    const streams = cloneDefaultConfig('redis_streams') as RedisStreamsConfig;
    const rsOut = simulateRedisStreams({ ...streams, consumers: 1, batchSize: 5 }, 2000, 0, 0);
    expect(rsOut.newQueueDepth).toBeGreaterThan(0);
  });
});

describe('Distributed System Patterns', () => {
  it('trips Circuit Breaker when downstream is overloaded', () => {
    const cbCfg: PatternNodeConfig = {
      ...(cloneDefaultConfig('pattern_node') as PatternNodeConfig),
      patternKind: 'circuit_breaker',
    };
    const healthyOut = simulatePatternNode(cbCfg, 1000, false, 0);
    const trippedOut = simulatePatternNode(cbCfg, 1000, true, 0);
    expect(healthyOut.shedRps).toBe(0);
    expect(trippedOut.shedRps).toBeGreaterThan(0);
    expect(trippedOut.healthStatus).toBe('degraded');
  });

  it('improves PostgreSQL throughput when DB Sharding pattern is connected', () => {
    const traffic: TrafficProfile = {
      requestsPerSecond: 2500,
      concurrentUsers: 500,
      durationSeconds: 5,
      pattern: 'constant',
      readWriteRatio: 0.5,
      avgPayloadKb: 8,
      spikeMultiplier: 1,
      seed: 1,
    };

    const appNoShard = makeNode('app', 'app_server', { replicas: 6, maxRps: 600 });
    const dbNoShard = makeNode('db', 'postgres_db', { maxQps: 1000, readReplicas: 0 });
    const resNoShard = runSimulation(
      { nodes: [appNoShard, dbNoShard], edges: [{ id: 'e1', source: 'app', target: 'db' }] },
      traffic
    );

    const shardPattern = makeNode('shard', 'pattern_node', {
      patternKind: 'db_sharding',
      category: 'Data',
      shardCount: 4,
    });
    const dbSharded = makeNode('db', 'postgres_db', { maxQps: 1000, readReplicas: 0 });
    const edgesSharded: InfraEdge[] = [
      { id: 'e1', source: 'app', target: 'shard' },
      { id: 'e2', source: 'shard', target: 'db' },
    ];
    const resSharded = runSimulation(
      { nodes: [appNoShard, shardPattern, dbSharded], edges: edgesSharded },
      traffic
    );

    expect(resSharded.summary.overallErrorRatePercent).toBeLessThan(
      resNoShard.summary.overallErrorRatePercent
    );
  });
});

describe('Hot-Key Skew, Replication Lag & Challenge Evaluator', () => {
  it('reduces Kafka throughput under hot-key partition skew', () => {
    const cfg = cloneDefaultConfig('kafka_cluster') as KafkaClusterConfig;
    const uniform = simulateKafka(cfg, 4000, 0, 0, 0);
    const skewed = simulateKafka(cfg, 4000, 0, 0, 0.8);
    expect(skewed.newQueueDepth).toBeGreaterThanOrEqual(uniform.newQueueDepth);
    expect(skewed.processedRps).toBeLessThanOrEqual(uniform.processedRps);
  });

  it('models replication lag & stale reads for eventual consistency vs zero stale reads for strong consistency', () => {
    const traffic: TrafficProfile = {
      requestsPerSecond: 1200,
      concurrentUsers: 400,
      durationSeconds: 5,
      pattern: 'constant',
      readWriteRatio: 0.6,
      avgPayloadKb: 8,
      spikeMultiplier: 1,
      seed: 1,
    };
    const app = makeNode('app', 'app_server', { replicas: 3, maxRps: 600 });
    const dbEventual = makeNode('db', 'postgres_db', {
      maxQps: 1000,
      readReplicas: 2,
      consistencyMode: 'eventual',
    });
    const resEventual = runSimulation(
      { nodes: [app, dbEventual], edges: [{ id: 'e1', source: 'app', target: 'db' }] },
      traffic
    );

    const dbStrong = makeNode('db', 'postgres_db', {
      maxQps: 1000,
      readReplicas: 2,
      consistencyMode: 'strong',
    });
    const resStrong = runSimulation(
      { nodes: [app, dbStrong], edges: [{ id: 'e1', source: 'app', target: 'db' }] },
      traffic
    );

    expect(resEventual.summary.peakReplicationLagMs).toBeGreaterThan(0);
    expect(resEventual.summary.avgStaleReadPercent).toBeGreaterThan(0);
    expect(resStrong.summary.peakReplicationLagMs).toBe(0);
    expect(resStrong.summary.avgStaleReadPercent).toBe(0);
  });

  it('evaluates challenge pass/fail criteria accurately', () => {
    const app = makeNode('app', 'app_server', { replicas: 2, maxRps: 600 });
    const traffic: TrafficProfile = {
      requestsPerSecond: 500,
      concurrentUsers: 200,
      durationSeconds: 5,
      pattern: 'constant',
      readWriteRatio: 0.8,
      avgPayloadKb: 8,
      spikeMultiplier: 1,
      seed: 1,
    };
    const sim = runSimulation({ nodes: [app], edges: [] }, traffic);
    const evalPass = evaluateChallenge(
      {
        id: 'test-sc',
        title: 'Test',
        slug: 'test',
        category: 'Web',
        difficulty: 'Beginner',
        summary: '',
        explanation: '',
        nodes: [app],
        edges: [],
        defaultTraffic: traffic,
        suggestedExperiments: [],
        knownBottlenecks: [],
        challenge: {
          maxP95LatencyMs: 200,
          maxErrorRatePercent: 1,
          maxMonthlyCostUsd: 1000,
          minThroughputRps: 400,
        },
      },
      sim,
      {
        profileId: 'generic',
        profileName: 'Generic',
        profileVersion: '1',
        isIllustrative: true,
        nodeCosts: [],
        computeMonthlyUsd: 200,
        databaseMonthlyUsd: 0,
        cachingMonthlyUsd: 0,
        networkingMonthlyUsd: 0,
        messagingMonthlyUsd: 0,
        storageMonthlyUsd: 0,
        estimatedDataTransferMonthlyUsd: 10,
        totalMonthlyUsd: 210,
        totalAnnualUsd: 2520,
        costPerMillionRequestsUsd: 1,
        costPerSuccessfulRequestUsd: 0.000001,
      }
    );
    expect(evalPass.passed).toBe(true);
    expect(evalPass.score).toBe(100);
  });
});

describe('Classic Algorithms & Multi-Region Failover', () => {
  it('computes consistent hashing with low key churn when adding a node', () => {
    const keys = Array.from({ length: 400 }, (_, i) => `k:${i}`);
    const before = evaluateConsistentHashing(['n1', 'n2', 'n3'], keys, 50);
    const after = evaluateConsistentHashing(['n1', 'n2', 'n3', 'n4'], keys, 50);
    const churn = computeKeyChurnPercent(before.assignments, after.assignments);
    expect(churn).toBeLessThan(40);
    expect(churn).toBeGreaterThan(10);
  });

  it('implements Bloom Filter with zero false negatives', () => {
    const bf = new BloomFilterSim(128, 3);
    bf.insert('alpha');
    bf.insert('beta');
    expect(bf.mightContain('alpha').result).toBe(true);
    expect(bf.mightContain('beta').result).toBe(true);
    expect(bf.theoreticalFalsePositiveRate()).toBeGreaterThan(0);
  });

  it('enforces Token Bucket capacity and refill rate', () => {
    const ticks = simulateTokenBucket(100, 40, [40, 150, 40]);
    expect(ticks[0].rejected).toBe(0);
    expect(ticks[1].accepted).toBe(100);
    expect(ticks[1].rejected).toBe(50);
  });

  it('simulates Raft quorum election and prevents split-brain when minority is partitioned', () => {
    const ok = simulateRaftElection(5, [], ['node-4', 'node-5'], 1);
    expect(ok.quorumAchieved).toBe(true);
    expect(ok.leaderId).toBe('node-1');

    const halted = simulateRaftElection(5, ['node-1', 'node-2'], ['node-3'], 1);
    expect(halted.quorumAchieved).toBe(false);
    expect(halted.leaderId).toBeNull();
  });

  it('fails over traffic across regions on region_outage', () => {
    const lb = makeNode('lb', 'load_balancer', { healthCheckEnabled: true });
    const appUs = makeNode('app-us', 'app_server', { replicas: 2, maxRps: 600 });
    appUs.data.region = 'us-east';
    const appEu = makeNode('app-eu', 'app_server', { replicas: 2, maxRps: 600 });
    appEu.data.region = 'eu-west';

    const traffic: TrafficProfile = {
      requestsPerSecond: 600,
      concurrentUsers: 200,
      durationSeconds: 3,
      pattern: 'constant',
      readWriteRatio: 0.8,
      avgPayloadKb: 8,
      spikeMultiplier: 1,
      seed: 1,
    };

    const res = runSimulation(
      {
        nodes: [lb, appUs, appEu],
        edges: [
          { id: 'e1', source: 'lb', target: 'app-us' },
          { id: 'e2', source: 'lb', target: 'app-eu' },
        ],
      },
      traffic,
      [
        {
          id: 'reg-down',
          type: 'region_outage',
          targetRegion: 'us-east',
          enabled: true,
          label: 'us-east outage',
        },
      ]
    );

    expect(res.ticks[0].nodeMetrics['app-us'].healthStatus).toBe('failed');
    expect(res.ticks[0].nodeMetrics['app-eu'].incomingRps).toBeCloseTo(600, 0);
    expect(res.summary.survived).toBe(true);
  });
});
