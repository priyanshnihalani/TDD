import type {
  ApiProtocolConfig,
  AppServerConfig,
  BullMqConfig,
  CdnConfig,
  GcpPubSubConfig,
  InfraEdge,
  InfraNode,
  KafkaClusterConfig,
  LoadBalancerConfig,
  MessageQueueConfig,
  NodeHealthStatus,
  PatternNodeConfig,
  PostgresDbConfig,
  PricingProfile,
  RabbitMqConfig,
  RedisCacheConfig,
  RedisStreamsConfig,
  WorkerServerConfig,
} from '../types';
import type {
  EdgeTickMetrics,
  InjectedFailure,
  NodeTickMetrics,
  ScalingEvent,
  SimulationResult,
  SimulationSummary,
  SimulationTick,
  TrafficProfile,
} from '../types';
import { calculateArchitectureCost, DEFAULT_PRICING_PROFILES } from '../pricing-engine';
import { generateTrafficSeries } from './trafficGenerator';
import { simulateApiProtocol } from './protocolModels';
import {
  simulateBullMq,
  simulateGcpPubSub,
  simulateKafka,
  simulateRabbitMq,
  simulateRedisStreams,
} from './messagingModels';
import { simulatePatternNode } from './patternModels';

interface RuntimeNodeState {
  activeReplicas: number;
  lastScaleTick: number;
  queueDepth: number;
}

function getTopologicalOrder(nodes: InfraNode[], edges: InfraEdge[]): InfraNode[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const nodeMap = new Map<string, InfraNode>();

  for (const n of nodes) {
    nodeMap.set(n.id, n);
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
      adj.get(e.source)!.push(e.target);
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const ordered: InfraNode[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodeMap.get(id);
    if (node) ordered.push(node);
    for (const next of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  // Include any remaining nodes (e.g. if a cycle existed)
  for (const n of nodes) {
    if (!ordered.some((o) => o.id === n.id)) {
      ordered.push(n);
    }
  }

  return ordered;
}

function detectSinglePointsOfFailure(nodes: InfraNode[], edges: InfraEdge[]): string[] {
  const spofs: string[] = [];
  const connectedIds = new Set<string>();
  for (const e of edges) {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  }

  for (const node of nodes) {
    if (nodes.length > 1 && !connectedIds.has(node.id)) continue;

    if (node.data.type === 'load_balancer') {
      const cfg = node.data.config as LoadBalancerConfig;
      if (cfg.instances <= 1) spofs.push(`${node.data.name} (1 LB instance)`);
    } else if (node.data.type === 'app_server') {
      const cfg = node.data.config as AppServerConfig;
      const peerAppServers = nodes.filter(
        (n) => n.data.type === 'app_server' && connectedIds.has(n.id)
      );
      if (cfg.replicas <= 1 && peerAppServers.length <= 1) {
        spofs.push(`${node.data.name} (1 replica, no redundant cluster)`);
      }
    } else if (node.data.type === 'postgres_db') {
      const cfg = node.data.config as PostgresDbConfig;
      if (cfg.readReplicas === 0) {
        spofs.push(`${node.data.name} (0 read replicas)`);
      }
    }
  }
  return spofs;
}

function computeQueueingLatency(baseMs: number, loadRatio: number): number {
  const clamped = Math.min(0.96, Math.max(0, loadRatio));
  if (clamped < 0.5) {
    return baseMs * (1 + clamped * 0.35);
  }
  return baseMs * (1 + (clamped * clamped) / (1 - clamped));
}

export function runSimulation(
  graph: { id?: string; name?: string; nodes: InfraNode[]; edges: InfraEdge[] },
  traffic: TrafficProfile,
  failures: InjectedFailure[] = [],
  pricingProfile: PricingProfile = DEFAULT_PRICING_PROFILES.generic
): SimulationResult {
  const nodes = graph.nodes;
  const edges = graph.edges;
  const orderedNodes = getTopologicalOrder(nodes, edges);
  const trafficSeries = generateTrafficSeries(traffic, failures);
  const activeFailures = failures.filter((f) => f.enabled);

  const crashedNodeIds = new Set(
    activeFailures
      .filter((f) => f.type === 'node_crash' && f.targetNodeId)
      .map((f) => f.targetNodeId!)
  );
  const downedRegions = new Set(
    activeFailures
      .filter((f) => f.type === 'region_outage' && f.targetRegion)
      .map((f) => f.targetRegion!)
  );
  for (const n of nodes) {
    if (n.data.region && downedRegions.has(n.data.region)) {
      crashedNodeIds.add(n.id);
    }
  }
  const packetLossFailure = activeFailures.find((f) => f.type === 'packet_loss');
  const networkLatencyFailure = activeFailures.find((f) => f.type === 'network_latency');
  const dbExhaustionFailure = activeFailures.find((f) => f.type === 'db_connection_exhaustion');

  const runtimeState = new Map<string, RuntimeNodeState>();
  for (const n of nodes) {
    const replicas =
      n.data.type === 'app_server' ? (n.data.config as AppServerConfig).replicas : 1;
    runtimeState.set(n.id, {
      activeReplicas: replicas,
      lastScaleTick: -999,
      queueDepth: 0,
    });
  }

  const outgoingEdgesMap = new Map<string, InfraEdge[]>();
  const incomingEdgesMap = new Map<string, InfraEdge[]>();
  for (const n of nodes) {
    outgoingEdgesMap.set(n.id, []);
    incomingEdgesMap.set(n.id, []);
  }
  for (const e of edges) {
    outgoingEdgesMap.get(e.source)?.push(e);
    incomingEdgesMap.get(e.target)?.push(e);
  }

  // Entry nodes: nodes with no incoming edges, preferring CDN -> LB -> AppServer
  let entryNodes = orderedNodes.filter((n) => (incomingEdgesMap.get(n.id)?.length ?? 0) === 0);
  if (entryNodes.length === 0 && orderedNodes.length > 0) {
    entryNodes = [orderedNodes[0]];
  }
  const activeEntryNodes = entryNodes.filter((n) =>
    ['client_browser', 'cdn', 'load_balancer', 'app_server', 'api_protocol', 'pattern_node'].includes(n.data.type)
  );
  const effectiveEntryNodes = activeEntryNodes.length > 0 ? activeEntryNodes : entryNodes;

  const baseCostEstimate = calculateArchitectureCost(
    nodes,
    pricingProfile,
    traffic.requestsPerSecond,
    traffic.avgPayloadKb
  );

  const ticks: SimulationTick[] = [];
  const scalingEvents: ScalingEvent[] = [];

  for (let t = 0; t < trafficSeries.length; t++) {
    const rawIncomingRps = trafficSeries[t];
    const packetLossRatio = packetLossFailure?.packetLossRatio ?? 0;
    const droppedAtNetwork = rawIncomingRps * Math.min(0.95, Math.max(0, packetLossRatio));
    const deliveredToEntryRps = Math.max(0, rawIncomingRps - droppedAtNetwork);

    const nodeIncoming = new Map<string, number>();
    for (const n of nodes) nodeIncoming.set(n.id, 0);

    if (effectiveEntryNodes.length > 0) {
      const perEntry = deliveredToEntryRps / effectiveEntryNodes.length;
      for (const entry of effectiveEntryNodes) {
        nodeIncoming.set(entry.id, perEntry);
      }
    }

    const nodeMetrics: Record<string, NodeTickMetrics> = {};
    const edgeMetrics: Record<string, EdgeTickMetrics> = {};

    let tickFailedRps = droppedAtNetwork;
    let tickDroppedRps = droppedAtNetwork;
    let tickQueuedRequests = 0;
    let totalWeightedLatency = 0;
    let latencyWeight = 0;
    let cpuSum = 0;
    let cpuCount = 0;
    let memSum = 0;
    let memCount = 0;
    let dbUtilMax = 0;
    let cacheHitWeightedSum = 0;
    let cacheRpsSum = 0;
    let totalQueueDepth = 0;
    let tickReplicationLagMs = 0;
    let tickStaleReadPercent = 0;
    let bottleneckNodeId: string | null = null;
    let bottleneckNodeName: string | null = null;
    let maxPressure = -1;

    for (const node of orderedNodes) {
      const incoming = nodeIncoming.get(node.id) ?? 0;
      const state = runtimeState.get(node.id)!;
      const outEdges = outgoingEdgesMap.get(node.id) ?? [];
      const isCrashed = crashedNodeIds.has(node.id) || Boolean(node.data.injectedFailure);
      const inEdgesForWan = incomingEdgesMap.get(node.id) ?? [];
      const hasCrossRegionWan = inEdgesForWan.some((ie) => {
        const src = nodes.find((n) => n.id === ie.source);
        return src?.data.region && node.data.region && src.data.region !== node.data.region;
      });
      const wanPenaltyMs = hasCrossRegionWan ? 45 : 0;
      const extraLatency =
        wanPenaltyMs +
        (networkLatencyFailure &&
        (!networkLatencyFailure.targetNodeId || networkLatencyFailure.targetNodeId === node.id)
          ? networkLatencyFailure.latencyIncreaseMs ?? 120
          : 0);

      let processed = 0;
      let failed = 0;
      let queued = 0;
      let dropped = 0;
      let avgLatencyMs = 1;
      let cpuUtil = 0;
      let memUtil = 15;
      let activeConn = 0;
      let connPoolUtil = 0;
      let healthStatus: NodeHealthStatus = 'healthy';
      let cacheHitRatio: number | undefined;
      let queueDepth: number | undefined;
      let activeReplicas: number | undefined;

      if (isCrashed) {
        failed = incoming;
        dropped = incoming;
        healthStatus = 'failed';
        avgLatencyMs = 0;
        cpuUtil = 0;
        memUtil = 0;
      } else {
        switch (node.data.type) {
          case 'client_browser': {
            processed = incoming;
            avgLatencyMs = 0;
            cpuUtil = 0;
            memUtil = 0;
            healthStatus = 'healthy';
            if (outEdges.length > 0) {
              const perEdge = processed / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: false,
                };
              }
            }
            break;
          }

          case 'cdn': {
            const cfg = node.data.config as CdnConfig;
            const maxRps = Math.max(100, cfg.bandwidthGbps * 2500);
            const loadRatio = incoming / maxRps;
            processed = Math.min(incoming, maxRps);
            dropped = Math.max(0, incoming - maxRps);
            failed = dropped;
            cacheHitRatio = cfg.cacheHitRatio;
            cpuUtil = Math.min(100, loadRatio * 65);
            memUtil = Math.min(100, 25 + loadRatio * 45);
            avgLatencyMs = computeQueueingLatency(8, loadRatio) + extraLatency;
            healthStatus = loadRatio > 1 ? 'overloaded' : loadRatio > 0.8 ? 'degraded' : 'healthy';

            const originRps = processed * (1 - cfg.cacheHitRatio);
            cacheHitWeightedSum += processed * cfg.cacheHitRatio;
            cacheRpsSum += processed;
            if (outEdges.length > 0) {
              const perEdge = originRps / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: loadRatio > 1,
                };
              }
            }
            break;
          }

          case 'load_balancer': {
            const cfg = node.data.config as LoadBalancerConfig;
            const maxRps = Math.max(100, cfg.maxConnections * cfg.instances * 0.8);
            const loadRatio = incoming / maxRps;
            activeConn = Math.min(cfg.maxConnections * cfg.instances, incoming * 0.4);
            connPoolUtil = Math.min(100, (activeConn / (cfg.maxConnections * cfg.instances)) * 100);
            processed = Math.min(incoming, maxRps);
            dropped = Math.max(0, incoming - maxRps);
            failed = dropped;
            cpuUtil = Math.min(100, loadRatio * 70);
            memUtil = Math.min(100, 20 + loadRatio * 40);
            avgLatencyMs = computeQueueingLatency(3, loadRatio) + extraLatency;
            healthStatus = loadRatio > 1 ? 'overloaded' : loadRatio > 0.8 ? 'degraded' : 'healthy';

            // Distribute across healthy targets if healthCheckEnabled
            const candidateEdges = cfg.healthCheckEnabled
              ? outEdges.filter((e) => !crashedNodeIds.has(e.target))
              : outEdges;

            if (candidateEdges.length > 0) {
              const perEdge = processed / candidateEdges.length;
              for (const edge of outEdges) {
                const isTargetHealthy = candidateEdges.some((ce) => ce.id === edge.id);
                const rps = isTargetHealthy ? perEdge : 0;
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + rps);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps,
                  isOverloaded: loadRatio > 1,
                };
              }
            }
            break;
          }

          case 'app_server': {
            const cfg = node.data.config as AppServerConfig;
            activeReplicas = state.activeReplicas;
            const totalMaxRps = Math.max(10, cfg.maxRps * activeReplicas);
            const loadRatio = incoming / totalMaxRps;

            cpuUtil = Math.min(100, loadRatio * 88);
            memUtil = Math.min(100, 30 + loadRatio * 55);
            activeConn = Math.min(
              cfg.maxConcurrentRequests * activeReplicas,
              incoming * (cfg.processingTimeMs / 1000) * 1.5
            );
            connPoolUtil = Math.min(
              100,
              (activeConn / Math.max(1, cfg.maxConcurrentRequests * activeReplicas)) * 100
            );

            // Auto-scaling evaluation
            if (cfg.autoScalingEnabled) {
              const cooldownReady = t - state.lastScaleTick >= cfg.scalingCooldownSec;
              if (cooldownReady && cpuUtil > cfg.cpuScalingThreshold && activeReplicas < cfg.maxReplicas) {
                const step = cpuUtil > 92 ? 2 : 1;
                const nextRep = Math.min(cfg.maxReplicas, activeReplicas + step);
                if (nextRep !== activeReplicas) {
                  scalingEvents.push({
                    tick: t,
                    nodeId: node.id,
                    nodeName: node.data.name,
                    fromReplicas: activeReplicas,
                    toReplicas: nextRep,
                    reason: `CPU ${cpuUtil.toFixed(1)}% exceeded threshold ${cfg.cpuScalingThreshold}%`,
                    cpuUtilization: cpuUtil,
                  });
                  state.activeReplicas = nextRep;
                  state.lastScaleTick = t;
                  activeReplicas = nextRep;
                }
              } else if (
                cooldownReady &&
                cpuUtil < cfg.scaleDownThreshold &&
                activeReplicas > cfg.minReplicas
              ) {
                const nextRep = Math.max(cfg.minReplicas, activeReplicas - 1);
                if (nextRep !== activeReplicas) {
                  scalingEvents.push({
                    tick: t,
                    nodeId: node.id,
                    nodeName: node.data.name,
                    fromReplicas: activeReplicas,
                    toReplicas: nextRep,
                    reason: `CPU ${cpuUtil.toFixed(1)}% below scale-down threshold ${cfg.scaleDownThreshold}%`,
                    cpuUtilization: cpuUtil,
                  });
                  state.activeReplicas = nextRep;
                  state.lastScaleTick = t;
                  activeReplicas = nextRep;
                }
              }
            }

            const effectiveCap = Math.max(10, cfg.maxRps * state.activeReplicas);
            const effectiveLoad = incoming / effectiveCap;
            processed = Math.min(incoming, effectiveCap);
            const excess = Math.max(0, incoming - effectiveCap);
            queued = Math.min(excess, cfg.maxConcurrentRequests * state.activeReplicas * 0.5);
            dropped = Math.max(0, excess - queued);
            failed = dropped;
            avgLatencyMs = computeQueueingLatency(cfg.processingTimeMs, effectiveLoad) + extraLatency;
            healthStatus =
              effectiveLoad > 1.05 ? 'overloaded' : effectiveLoad > 0.8 ? 'degraded' : 'healthy';

            // Route downstream to cache, db, and message queue
            const redisEdges = outEdges.filter(
              (e) => nodes.find((n) => n.id === e.target)?.data.type === 'redis_cache'
            );
            const dbEdges = outEdges.filter(
              (e) => nodes.find((n) => n.id === e.target)?.data.type === 'postgres_db'
            );
            const mqEdges = outEdges.filter((e) => {
              const t = nodes.find((n) => n.id === e.target)?.data.type;
              return (
                t === 'message_queue' ||
                t === 'kafka_cluster' ||
                t === 'rabbitmq_broker' ||
                t === 'gcp_pubsub' ||
                t === 'bullmq_queue' ||
                t === 'redis_streams'
              );
            });
            const otherEdges = outEdges.filter(
              (e) =>
                !redisEdges.includes(e) && !dbEdges.includes(e) && !mqEdges.includes(e)
            );

            const readFrac = traffic.readWriteRatio;
            const writeFrac = 1 - readFrac;

            if (redisEdges.length > 0) {
              const cacheRps = processed * readFrac;
              const perRedis = cacheRps / redisEdges.length;
              for (const edge of redisEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perRedis);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perRedis,
                  isOverloaded: effectiveLoad > 1,
                };
              }
            }

            if (dbEdges.length > 0) {
              // If Redis is present, direct DB traffic is primarily writes; otherwise all reads+writes
              const directDbRps = redisEdges.length > 0 ? processed * writeFrac : processed;
              const perDb = directDbRps / dbEdges.length;
              for (const edge of dbEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perDb);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perDb,
                  isOverloaded: effectiveLoad > 1,
                };
              }
            }

            if (mqEdges.length > 0) {
              const asyncRps = processed * Math.max(0.15, writeFrac * 0.5);
              const perMq = asyncRps / mqEdges.length;
              for (const edge of mqEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perMq);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perMq,
                  isOverloaded: effectiveLoad > 1,
                };
              }
            }

            if (otherEdges.length > 0) {
              const perOther = processed / otherEdges.length;
              for (const edge of otherEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perOther);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perOther,
                  isOverloaded: effectiveLoad > 1,
                };
              }
            }
            break;
          }

          case 'redis_cache': {
            const cfg = node.data.config as RedisCacheConfig;
            const skew = Math.min(1, Math.max(0, traffic.hotKeySkew ?? 0));
            const maxRps = Math.max(100, cfg.maxConnections * 4 * (1 - skew * 0.45));
            const loadRatio = incoming / maxRps;
            // Eviction degrades hit ratio if memory is tight under high RPS
            const memoryPressure = Math.min(1, (incoming * traffic.avgPayloadKb) / (cfg.memorySizeGb * 15000));
            const effectiveHitRatio = Math.max(
              0.2,
              cfg.cacheHitRatio * (1 - memoryPressure * 0.25 - skew * 0.1)
            );

            cacheHitRatio = effectiveHitRatio;
            processed = Math.min(incoming, maxRps);
            dropped = Math.max(0, incoming - maxRps);
            failed = dropped;
            cpuUtil = Math.min(100, loadRatio * 60);
            memUtil = Math.min(100, 35 + memoryPressure * 60);
            activeConn = Math.min(cfg.maxConnections, incoming * 0.2);
            connPoolUtil = Math.min(100, (activeConn / cfg.maxConnections) * 100);
            avgLatencyMs = computeQueueingLatency(1.5, loadRatio) + extraLatency;
            healthStatus = loadRatio > 1 ? 'overloaded' : loadRatio > 0.8 ? 'degraded' : 'healthy';

            cacheHitWeightedSum += processed * effectiveHitRatio;
            cacheRpsSum += processed;

            const missRps = processed * (1 - effectiveHitRatio);
            if (outEdges.length > 0) {
              const perEdge = missRps / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: loadRatio > 1,
                };
              }
            }
            break;
          }

          case 'postgres_db': {
            const cfg = node.data.config as PostgresDbConfig;
            const effectiveMaxConn = dbExhaustionFailure
              ? Math.max(5, Math.round(cfg.maxConnections * 0.08))
              : cfg.maxConnections;

            const skew = Math.min(1, Math.max(0, traffic.hotKeySkew ?? 0));
            // Check incoming pattern nodes (DB Sharding, CQRS, Read/Write Splitting)
            const inEdges = incomingEdgesMap.get(node.id) ?? [];
            let patternScaleMultiplier = 1;
            for (const ie of inEdges) {
              const srcNode = nodes.find((n) => n.id === ie.source);
              if (srcNode?.data.type === 'pattern_node') {
                const pCfg = srcNode.data.config as PatternNodeConfig;
                if (pCfg.patternKind === 'db_sharding') {
                  patternScaleMultiplier *= Math.max(1, (pCfg.shardCount ?? 4) * (0.85 - skew * 0.5));
                } else if (
                  pCfg.patternKind === 'cqrs' ||
                  pCfg.patternKind === 'read_write_splitting'
                ) {
                  patternScaleMultiplier *= Math.max(1, pCfg.readReplicaBoost ?? 1.8);
                }
              }
            }

            const strongConsistency = cfg.consistencyMode === 'strong';
            const replicaReadBoost = strongConsistency ? 1 : 1 + cfg.readReplicas * 0.85;
            const readCap = cfg.maxQps * cfg.readWriteRatio * replicaReadBoost;
            const writeCap = cfg.maxQps * (1 - cfg.readWriteRatio);
            const totalCap = Math.max(10, (readCap + writeCap) * patternScaleMultiplier);

            // Replication lag & stale read modeling for eventual consistency with read replicas
            if (!strongConsistency && cfg.readReplicas > 0) {
              const writeRps = incoming * (1 - cfg.readWriteRatio);
              const writePressure = writeRps / Math.max(1, cfg.maxQps);
              tickReplicationLagMs = Math.max(
                tickReplicationLagMs,
                round2(5 + writePressure * 140)
              );
              tickStaleReadPercent = Math.max(
                tickStaleReadPercent,
                round2(Math.min(45, writePressure * 18))
              );
            }
            const connCapRps = effectiveMaxConn * 12;
            const bottleneckCap = Math.min(totalCap, connCapRps);

            const loadRatio = incoming / bottleneckCap;
            processed = Math.min(incoming, bottleneckCap);
            dropped = Math.max(0, incoming - bottleneckCap);
            failed = dropped;
            cpuUtil = Math.min(100, loadRatio * 92);
            memUtil = Math.min(100, 40 + loadRatio * 50);
            activeConn = Math.min(effectiveMaxConn, incoming / 12);
            connPoolUtil = Math.min(100, (activeConn / effectiveMaxConn) * 100);
            dbUtilMax = Math.max(dbUtilMax, Math.min(100, loadRatio * 100));
            avgLatencyMs = computeQueueingLatency(12, loadRatio) + extraLatency;
            healthStatus =
              loadRatio > 1.02 || connPoolUtil >= 98
                ? 'overloaded'
                : loadRatio > 0.8 || connPoolUtil > 80
                  ? 'degraded'
                  : 'healthy';
            break;
          }

          case 'message_queue': {
            const cfg = node.data.config as MessageQueueConfig;
            const totalInQueue = state.queueDepth + incoming;
            const overflow = Math.max(0, totalInQueue - cfg.maxQueueSize);
            const accepted = Math.min(totalInQueue, cfg.maxQueueSize);
            const drained = Math.min(accepted, cfg.messageProcessingRate);
            state.queueDepth = Math.max(0, accepted - drained);

            queueDepth = state.queueDepth;
            totalQueueDepth += state.queueDepth;
            queued = state.queueDepth;
            processed = drained;
            dropped = overflow;
            failed = overflow;
            const loadRatio = incoming / Math.max(1, cfg.messageProcessingRate);
            cpuUtil = Math.min(100, loadRatio * 55);
            memUtil = Math.min(100, (state.queueDepth / cfg.maxQueueSize) * 100);
            avgLatencyMs = computeQueueingLatency(5, loadRatio) + extraLatency;
            healthStatus =
              overflow > 0
                ? 'overloaded'
                : state.queueDepth > cfg.maxQueueSize * 0.7
                  ? 'degraded'
                  : 'healthy';

            if (outEdges.length > 0) {
              const perEdge = drained / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: overflow > 0,
                };
              }
            }
            break;
          }

          case 'worker_server': {
            const cfg = node.data.config as WorkerServerConfig;
            const maxJobsPerSec = cfg.workers * (1000 / Math.max(1, cfg.processingTimeMs)) * 10;
            const loadRatio = incoming / Math.max(1, maxJobsPerSec);
            processed = Math.min(incoming, maxJobsPerSec);
            dropped = Math.max(0, incoming - maxJobsPerSec);
            failed = dropped;
            cpuUtil = Math.min(100, loadRatio * 85);
            memUtil = Math.min(100, 30 + loadRatio * 50);
            avgLatencyMs = computeQueueingLatency(cfg.processingTimeMs, loadRatio) + extraLatency;
            healthStatus = loadRatio > 1 ? 'overloaded' : loadRatio > 0.8 ? 'degraded' : 'healthy';

            if (outEdges.length > 0) {
              const perEdge = processed / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: loadRatio > 1,
                };
              }
            }
            break;
          }

          case 'api_protocol': {
            const cfg = node.data.config as ApiProtocolConfig;
            const out = simulateApiProtocol(cfg, incoming, extraLatency);
            processed = out.processedRps;
            dropped = out.droppedRps;
            failed = dropped;
            avgLatencyMs = out.avgLatencyMs;
            cpuUtil = out.cpuUtilization;
            memUtil = out.memoryUtilization;
            activeConn = out.activeConnections;
            connPoolUtil = out.connectionPoolUtilization;
            healthStatus = out.healthStatus;

            if (outEdges.length > 0) {
              const perEdge = processed / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: healthStatus === 'overloaded',
                };
              }
            }
            break;
          }

          case 'kafka_cluster':
          case 'rabbitmq_broker':
          case 'gcp_pubsub':
          case 'bullmq_queue':
          case 'redis_streams': {
            const redisCrashed = nodes.some(
              (n) => n.data.type === 'redis_cache' && crashedNodeIds.has(n.id)
            );
            const msgOut =
              node.data.type === 'kafka_cluster'
                ? simulateKafka(node.data.config as KafkaClusterConfig, incoming, state.queueDepth, extraLatency, traffic.hotKeySkew ?? 0)
                : node.data.type === 'rabbitmq_broker'
                  ? simulateRabbitMq(node.data.config as RabbitMqConfig, incoming, state.queueDepth, extraLatency)
                  : node.data.type === 'gcp_pubsub'
                    ? simulateGcpPubSub(node.data.config as GcpPubSubConfig, incoming, state.queueDepth, extraLatency)
                    : node.data.type === 'bullmq_queue'
                      ? simulateBullMq(node.data.config as BullMqConfig, incoming, state.queueDepth, extraLatency, redisCrashed)
                      : simulateRedisStreams(node.data.config as RedisStreamsConfig, incoming, state.queueDepth, extraLatency);

            state.queueDepth = msgOut.newQueueDepth;
            queueDepth = msgOut.newQueueDepth;
            totalQueueDepth += msgOut.newQueueDepth;
            queued = msgOut.newQueueDepth;
            processed = msgOut.processedRps;
            dropped = msgOut.droppedRps;
            failed = dropped;
            avgLatencyMs = msgOut.avgLatencyMs;
            cpuUtil = msgOut.cpuUtilization;
            memUtil = msgOut.memoryUtilization;
            healthStatus = msgOut.healthStatus;

            if (outEdges.length > 0) {
              const perEdge = processed / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: healthStatus === 'overloaded',
                };
              }
            }
            break;
          }

          case 'pattern_node': {
            const cfg = node.data.config as PatternNodeConfig;
            const prevTick = ticks[t - 1];
            const downstreamOverloaded = outEdges.some((e) => {
              const prevStatus = prevTick?.nodeMetrics[e.target]?.healthStatus;
              return prevStatus === 'overloaded' || prevStatus === 'failed' || crashedNodeIds.has(e.target);
            });
            const patOut = simulatePatternNode(cfg, incoming, downstreamOverloaded, extraLatency);
            processed = patOut.forwardedRps;
            dropped = patOut.shedRps;
            failed = dropped;
            avgLatencyMs = patOut.latencyDeltaMs;
            cpuUtil = Math.min(100, (incoming / 5000) * 35);
            memUtil = 20;
            healthStatus = patOut.healthStatus;

            if (outEdges.length > 0) {
              const perEdge = processed / outEdges.length;
              for (const edge of outEdges) {
                nodeIncoming.set(edge.target, (nodeIncoming.get(edge.target) ?? 0) + perEdge);
                edgeMetrics[edge.id] = {
                  edgeId: edge.id,
                  source: edge.source,
                  target: edge.target,
                  rps: perEdge,
                  isOverloaded: dropped > 0,
                };
              }
            }
            break;
          }
        }
      }

      tickFailedRps += failed;
      tickDroppedRps += dropped;
      tickQueuedRequests += queued;

      if (processed > 0 || incoming > 0) {
        totalWeightedLatency += avgLatencyMs * Math.max(1, incoming);
        latencyWeight += Math.max(1, incoming);
      }

      cpuSum += cpuUtil;
      cpuCount += 1;
      memSum += memUtil;
      memCount += 1;

      const pressure = Math.max(cpuUtil, connPoolUtil, failed > 0 ? 105 : 0);
      if (pressure > maxPressure && (incoming > 0 || isCrashed)) {
        maxPressure = pressure;
        bottleneckNodeId = node.id;
        bottleneckNodeName = node.data.name;
      }

      nodeMetrics[node.id] = {
        nodeId: node.id,
        nodeName: node.data.name,
        incomingRps: round2(incoming),
        processedRps: round2(processed),
        failedRps: round2(failed),
        queuedRequests: round2(queued),
        droppedRequests: round2(dropped),
        avgLatencyMs: round2(avgLatencyMs),
        cpuUtilization: round2(cpuUtil),
        memoryUtilization: round2(memUtil),
        activeConnections: round2(activeConn),
        connectionPoolUtilization: round2(connPoolUtil),
        cacheHitRatio,
        queueDepth,
        activeReplicas,
        healthStatus,
      };
    }

    const successfulRps = Math.max(0, rawIncomingRps - tickFailedRps);
    const avgLatencyMs = latencyWeight > 0 ? totalWeightedLatency / latencyWeight : 0;
    const errorRatePercent =
      rawIncomingRps > 0 ? Math.min(100, (tickFailedRps / rawIncomingRps) * 100) : 0;

    ticks.push({
      tick: t,
      incomingRps: round2(rawIncomingRps),
      successfulRps: round2(successfulRps),
      failedRps: round2(tickFailedRps),
      queuedRequests: round2(tickQueuedRequests),
      droppedRequests: round2(tickDroppedRps),
      avgLatencyMs: round2(avgLatencyMs),
      p50LatencyMs: round2(avgLatencyMs * 0.88),
      p95LatencyMs: round2(avgLatencyMs * 1.85),
      p99LatencyMs: round2(avgLatencyMs * 2.65),
      throughputRps: round2(successfulRps),
      avgCpuUtilization: cpuCount > 0 ? round2(cpuSum / cpuCount) : 0,
      avgMemoryUtilization: memCount > 0 ? round2(memSum / memCount) : 0,
      dbUtilization: round2(dbUtilMax),
      cacheHitRatio: cacheRpsSum > 0 ? round2(cacheHitWeightedSum / cacheRpsSum) : 0,
      queueDepth: round2(totalQueueDepth),
      errorRatePercent: round2(errorRatePercent),
      replicationLagMs: round2(tickReplicationLagMs),
      staleReadPercent: round2(tickStaleReadPercent),
      bottleneckNodeId,
      bottleneckNodeName,
      nodeMetrics,
      edgeMetrics,
      estimatedHourlyCostUsd: round2(baseCostEstimate.totalMonthlyUsd / 730),
    });
  }

  const summary = buildSummary(ticks, nodes, edges);

  return {
    id: `sim-${Date.now().toString(36)}`,
    architectureId: graph.id ?? 'arch-local',
    architectureName: graph.name ?? 'Untitled Architecture',
    trafficProfile: traffic,
    failures,
    ticks,
    scalingEvents,
    summary,
    isEstimate: true,
    disclaimer:
      'Estimated simulation results generated by a deterministic mathematical model; not a real-world production benchmark.',
    createdAt: new Date().toISOString(),
  };
}

function buildSummary(
  ticks: SimulationTick[],
  nodes: InfraNode[],
  edges: InfraEdge[]
): SimulationSummary {
  const n = Math.max(1, ticks.length);
  let totalRequests = 0;
  let successfulRequests = 0;
  let failedRequests = 0;
  let droppedRequests = 0;
  let latSum = 0;
  let p50Sum = 0;
  let p95Sum = 0;
  let p99Sum = 0;
  let peakThroughputRps = 0;
  let peakCpuUtilization = 0;
  let peakMemoryUtilization = 0;
  let peakDbUtilization = 0;
  let cacheSum = 0;
  let peakQueueDepth = 0;
  let peakReplicationLagMs = 0;
  let staleReadSum = 0;

  const bottleneckCounts = new Map<string, { name: string; count: number }>();

  for (const t of ticks) {
    totalRequests += t.incomingRps;
    successfulRequests += t.successfulRps;
    failedRequests += t.failedRps;
    droppedRequests += t.droppedRequests;
    latSum += t.avgLatencyMs;
    p50Sum += t.p50LatencyMs;
    p95Sum += t.p95LatencyMs;
    p99Sum += t.p99LatencyMs;
    peakThroughputRps = Math.max(peakThroughputRps, t.throughputRps);
    peakCpuUtilization = Math.max(peakCpuUtilization, t.avgCpuUtilization);
    peakMemoryUtilization = Math.max(peakMemoryUtilization, t.avgMemoryUtilization);
    peakDbUtilization = Math.max(peakDbUtilization, t.dbUtilization);
    cacheSum += t.cacheHitRatio;
    peakQueueDepth = Math.max(peakQueueDepth, t.queueDepth);
    peakReplicationLagMs = Math.max(peakReplicationLagMs, t.replicationLagMs);
    staleReadSum += t.staleReadPercent;

    if (t.bottleneckNodeId && t.bottleneckNodeName) {
      const prev = bottleneckCounts.get(t.bottleneckNodeId);
      bottleneckCounts.set(t.bottleneckNodeId, {
        name: t.bottleneckNodeName,
        count: (prev?.count ?? 0) + 1,
      });
    }
  }

  let bottleneckNodeId: string | null = null;
  let bottleneckNodeName: string | null = null;
  let maxCount = 0;
  for (const [id, info] of bottleneckCounts.entries()) {
    if (info.count > maxCount) {
      maxCount = info.count;
      bottleneckNodeId = id;
      bottleneckNodeName = info.name;
    }
  }

  const overallErrorRatePercent =
    totalRequests > 0 ? round2((failedRequests / totalRequests) * 100) : 0;

  return {
    totalRequests: Math.round(totalRequests),
    successfulRequests: Math.round(successfulRequests),
    failedRequests: Math.round(failedRequests),
    droppedRequests: Math.round(droppedRequests),
    avgLatencyMs: round2(latSum / n),
    p50LatencyMs: round2(p50Sum / n),
    p95LatencyMs: round2(p95Sum / n),
    p99LatencyMs: round2(p99Sum / n),
    peakThroughputRps: round2(peakThroughputRps),
    avgThroughputRps: round2(successfulRequests / n),
    overallErrorRatePercent,
    peakCpuUtilization: round2(peakCpuUtilization),
    peakMemoryUtilization: round2(peakMemoryUtilization),
    peakDbUtilization: round2(peakDbUtilization),
    avgCacheHitRatio: round2(cacheSum / n),
    peakQueueDepth: round2(peakQueueDepth),
    peakReplicationLagMs: round2(peakReplicationLagMs),
    avgStaleReadPercent: round2(staleReadSum / n),
    bottleneckNodeId,
    bottleneckNodeName,
    singlePointsOfFailure: detectSinglePointsOfFailure(nodes, edges),
    survived: overallErrorRatePercent < 5,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
