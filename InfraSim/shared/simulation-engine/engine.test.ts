import { describe, expect, it } from 'vitest';
import type {
  AppServerConfig,
  InfraEdge,
  InfraNode,
  PostgresDbConfig,
  RedisCacheConfig,
  TrafficProfile,
} from '../types';
import { cloneDefaultConfig, COMPONENT_CATALOG } from '../validators';
import { calculateArchitectureCost, DEFAULT_PRICING_PROFILES } from '../pricing-engine';
import { generateTrafficSeries, runSimulation } from './index';

function makeNode(
  id: string,
  type: InfraNode['data']['type'],
  configOverride?: Record<string, unknown>
): InfraNode {
  const config = {
    ...cloneDefaultConfig(type),
    ...(configOverride ?? {}),
  } as InfraNode['data']['config'];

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
      estimatedMonthlyCost: 50,
    },
  };
}

const baseTraffic: TrafficProfile = {
  requestsPerSecond: 1000,
  concurrentUsers: 500,
  durationSeconds: 20,
  pattern: 'constant',
  readWriteRatio: 0.8,
  avgPayloadKb: 10,
  spikeMultiplier: 2,
  seed: 123,
};

describe('Traffic Generator', () => {
  it('generates deterministic random traffic with the same seed', () => {
    const profile: TrafficProfile = { ...baseTraffic, pattern: 'random', seed: 999 };
    const a = generateTrafficSeries(profile);
    const b = generateTrafficSeries(profile);
    expect(a).toEqual(b);
    expect(a).toHaveLength(20);
  });

  it('applies sudden spike multiplier during spike window', () => {
    const profile: TrafficProfile = {
      ...baseTraffic,
      pattern: 'sudden_spike',
      requestsPerSecond: 500,
      spikeMultiplier: 3,
      durationSeconds: 10,
    };
    const series = generateTrafficSeries(profile);
    expect(series[0]).toBe(500);
    expect(series[4]).toBe(1500);
    expect(series[9]).toBe(500);
  });
});

describe('Simulation Engine', () => {
  it('routes traffic through LB -> App Server -> Redis -> Postgres and reduces DB load via cache hits', () => {
    const lb = makeNode('lb', 'load_balancer');
    const app = makeNode('app', 'app_server', { replicas: 3, maxRps: 600 } satisfies Partial<AppServerConfig>);
    const redis = makeNode('redis', 'redis_cache', { cacheHitRatio: 0.8 } satisfies Partial<RedisCacheConfig>);
    const db = makeNode('db', 'postgres_db', { maxQps: 1500, readReplicas: 1 } satisfies Partial<PostgresDbConfig>);

    const nodes = [lb, app, redis, db];
    const edges: InfraEdge[] = [
      { id: 'e1', source: 'lb', target: 'app' },
      { id: 'e2', source: 'app', target: 'redis' },
      { id: 'e3', source: 'redis', target: 'db' },
      { id: 'e4', source: 'app', target: 'db' },
    ];

    const result = runSimulation({ nodes, edges }, { ...baseTraffic, requestsPerSecond: 1000 });
    expect(result.ticks).toHaveLength(20);
    const firstTick = result.ticks[0];

    // App receives 1000 rps, 80% reads go to Redis (800 rps), 20% writes go directly to DB (200 rps)
    expect(firstTick.nodeMetrics['app'].incomingRps).toBeCloseTo(1000, 0);
    expect(firstTick.nodeMetrics['redis'].incomingRps).toBeCloseTo(800, 0);
    // Redis misses (20% of 800 = 160) + direct writes (200) = ~360 rps to DB
    expect(firstTick.nodeMetrics['db'].incomingRps).toBeLessThan(400);
    expect(result.summary.survived).toBe(true);
  });

  it('detects overload and failed requests when traffic exceeds app server capacity', () => {
    const lb = makeNode('lb', 'load_balancer');
    const app = makeNode('app', 'app_server', { replicas: 1, maxRps: 300, maxConcurrentRequests: 50 });
    const nodes = [lb, app];
    const edges: InfraEdge[] = [{ id: 'e1', source: 'lb', target: 'app' }];

    const result = runSimulation({ nodes, edges }, { ...baseTraffic, requestsPerSecond: 1200 });
    expect(result.summary.failedRequests).toBeGreaterThan(0);
    expect(result.summary.overallErrorRatePercent).toBeGreaterThan(50);
    expect(result.summary.survived).toBe(false);
    expect(result.ticks[0].nodeMetrics['app'].healthStatus).toBe('overloaded');
  });

  it('triggers horizontal auto-scaling when CPU exceeds threshold', () => {
    const lb = makeNode('lb', 'load_balancer');
    const app = makeNode('app', 'app_server', {
      replicas: 1,
      maxRps: 400,
      autoScalingEnabled: true,
      minReplicas: 1,
      maxReplicas: 5,
      cpuScalingThreshold: 70,
      scaleDownThreshold: 25,
      scalingCooldownSec: 2,
    });
    const nodes = [lb, app];
    const edges: InfraEdge[] = [{ id: 'e1', source: 'lb', target: 'app' }];

    const result = runSimulation({ nodes, edges }, { ...baseTraffic, requestsPerSecond: 900, durationSeconds: 15 });
    expect(result.scalingEvents.length).toBeGreaterThan(0);
    const lastTick = result.ticks[result.ticks.length - 1];
    expect(lastTick.nodeMetrics['app'].activeReplicas).toBeGreaterThan(1);
  });

  it('handles injected node_crash failure by marking node failed and redistributing LB traffic', () => {
    const lb = makeNode('lb', 'load_balancer', { healthCheckEnabled: true });
    const app1 = makeNode('app1', 'app_server', { replicas: 2, maxRps: 500 });
    const app2 = makeNode('app2', 'app_server', { replicas: 2, maxRps: 500 });
    const nodes = [lb, app1, app2];
    const edges: InfraEdge[] = [
      { id: 'e1', source: 'lb', target: 'app1' },
      { id: 'e2', source: 'lb', target: 'app2' },
    ];

    const result = runSimulation({ nodes, edges }, { ...baseTraffic, requestsPerSecond: 800 }, [
      {
        id: 'fail-1',
        type: 'node_crash',
        targetNodeId: 'app1',
        enabled: true,
        label: 'Crash App 1',
      },
    ]);

    const tick0 = result.ticks[0];
    expect(tick0.nodeMetrics['app1'].healthStatus).toBe('failed');
    expect(tick0.nodeMetrics['app1'].incomingRps).toBe(0);
    // All 800 rps routed to healthy app2
    expect(tick0.nodeMetrics['app2'].incomingRps).toBeCloseTo(800, 0);
    expect(result.summary.survived).toBe(true);
  });
});

describe('Pricing Engine', () => {
  it('calculates illustrative monthly and annual costs accurately', () => {
    const app = makeNode('app', 'app_server', { cpuCores: 4, ramGb: 8, replicas: 2 });
    const db = makeNode('db', 'postgres_db', { cpuCores: 4, ramGb: 16, storageCapacityGb: 100, readReplicas: 1 });
    const estimate = calculateArchitectureCost(
      [app, db],
      DEFAULT_PRICING_PROFILES.generic,
      500,
      10
    );
    expect(estimate.isIllustrative).toBe(true);
    expect(estimate.totalMonthlyUsd).toBeGreaterThan(0);
    expect(estimate.totalAnnualUsd).toBeCloseTo(estimate.totalMonthlyUsd * 12, 1);
    expect(estimate.costPerMillionRequestsUsd).not.toBeNull();
  });
});
