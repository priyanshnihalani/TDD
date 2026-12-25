import type {
  ApiProtocolConfig,
  ComponentConfig,
  ComponentType,
  InfraEdge,
  InfraNode,
  ProtocolType,
  TechnologySwitchPreview,
} from '@shared/types';
import {
  calculateNodeCapacityRps,
  cloneDefaultConfig,
  COMPONENT_CATALOG,
  isValidConnection,
} from '@shared/validators';
import { calculateNodeMonthlyCost } from '@shared/pricing-engine';

export interface SwitchTargetOption {
  id: string;
  label: string;
  targetType: ComponentType;
  protocolOverride?: ProtocolType;
}

export const SWITCH_TARGETS: SwitchTargetOption[] = [
  { id: 'rest', label: 'REST (HTTP/JSON)', targetType: 'api_protocol', protocolOverride: 'rest' },
  { id: 'grpc', label: 'gRPC (HTTP/2 + Protobuf)', targetType: 'api_protocol', protocolOverride: 'grpc' },
  { id: 'graphql', label: 'GraphQL', targetType: 'api_protocol', protocolOverride: 'graphql' },
  { id: 'websocket', label: 'WebSockets', targetType: 'api_protocol', protocolOverride: 'websocket' },
  { id: 'kafka_cluster', label: 'Apache Kafka', targetType: 'kafka_cluster' },
  { id: 'rabbitmq_broker', label: 'RabbitMQ', targetType: 'rabbitmq_broker' },
  { id: 'gcp_pubsub', label: 'Google Cloud Pub/Sub', targetType: 'gcp_pubsub' },
  { id: 'bullmq_queue', label: 'BullMQ (Redis)', targetType: 'bullmq_queue' },
  { id: 'redis_streams', label: 'Redis Streams', targetType: 'redis_streams' },
  { id: 'redis_cache', label: 'Redis Cache', targetType: 'redis_cache' },
  { id: 'postgres_db', label: 'PostgreSQL DB', targetType: 'postgres_db' },
];

export function previewTechnologySwitch(
  nodes: InfraNode[],
  edges: InfraEdge[],
  sourceNodeId: string,
  target: SwitchTargetOption
): TechnologySwitchPreview | null {
  const node = nodes.find((n) => n.id === sourceNodeId);
  if (!node) return null;

  const connectedEdges = edges.filter(
    (e) => e.source === sourceNodeId || e.target === sourceNodeId
  );

  let preservedEdges = 0;
  const incompatibleEdges: { edgeId: string; reason: string }[] = [];

  for (const edge of connectedEdges) {
    const srcType = edge.source === sourceNodeId ? target.targetType : nodes.find((n) => n.id === edge.source)?.data.type;
    const tgtType = edge.target === sourceNodeId ? target.targetType : nodes.find((n) => n.id === edge.target)?.data.type;
    if (srcType && tgtType) {
      const check = isValidConnection(srcType, tgtType);
      if (check.valid) {
        preservedEdges += 1;
      } else {
        incompatibleEdges.push({
          edgeId: edge.id,
          reason: check.reason ?? 'Incompatible connection after technology switch.',
        });
      }
    }
  }

  const migrationWarnings: string[] = [];
  const configAdjustments: string[] = [];

  if (target.targetType === 'api_protocol' && target.protocolOverride === 'grpc') {
    migrationWarnings.push('Browsers cannot call raw gRPC directly without gRPC-Web or an API Gateway.');
    configAdjustments.push('Serialization switched to Protocol Buffers; HTTP/2 multiplexing enabled.');
  }
  if (target.targetType === 'bullmq_queue') {
    migrationWarnings.push('BullMQ depends on Redis availability; ensure a Redis instance is provisioned.');
  }
  if (target.targetType === 'kafka_cluster') {
    configAdjustments.push('Configure partitions (>= consumers) and ackMode (0, 1, or all).');
  }
  if (incompatibleEdges.length > 0) {
    migrationWarnings.push(`${incompatibleEdges.length} incompatible edge(s) will be removed.`);
  }

  return {
    sourceNodeId,
    sourceName: node.data.name,
    fromType: COMPONENT_CATALOG[node.data.type].label,
    toType: target.label,
    preservedEdges,
    incompatibleEdges,
    migrationWarnings,
    configAdjustments,
  };
}

export function applyTechnologySwitch(
  nodes: InfraNode[],
  edges: InfraEdge[],
  sourceNodeId: string,
  target: SwitchTargetOption
): { nodes: InfraNode[]; edges: InfraEdge[] } {
  const preview = previewTechnologySwitch(nodes, edges, sourceNodeId, target);
  const badEdgeIds = new Set(preview?.incompatibleEdges.map((e) => e.edgeId) ?? []);

  const nextEdges = edges.filter((e) => !badEdgeIds.has(e.id));
  const nextNodes = nodes.map((n) => {
    if (n.id !== sourceNodeId) return n;
    let newConfig = cloneDefaultConfig(target.targetType) as ComponentConfig;
    if (target.targetType === 'api_protocol' && target.protocolOverride) {
      newConfig = {
        ...(newConfig as ApiProtocolConfig),
        protocol: target.protocolOverride,
        serialization: target.protocolOverride === 'grpc' ? 'protobuf' : 'json',
        streamingEnabled:
          target.protocolOverride === 'websocket' || target.protocolOverride === 'sse',
      };
    }
    return {
      ...n,
      type: target.targetType,
      data: {
        ...n.data,
        type: target.targetType,
        name: target.label,
        config: newConfig,
        capacityRps: calculateNodeCapacityRps(target.targetType, newConfig),
        estimatedMonthlyCost: calculateNodeMonthlyCost(target.targetType, newConfig).monthlyCost,
      },
    };
  });

  return { nodes: nextNodes, edges: nextEdges };
}

/**
 * Converts a synchronous App Server -> Postgres DB direct path into an asynchronous
 * App Server -> Kafka -> Worker -> Postgres DB pipeline.
 */
export function convertSyncToAsync(
  nodes: InfraNode[],
  edges: InfraEdge[]
): { nodes: InfraNode[]; edges: InfraEdge[]; converted: boolean } {
  const appNode = nodes.find((n) => n.data.type === 'app_server');
  const dbNode = nodes.find((n) => n.data.type === 'postgres_db');
  if (!appNode || !dbNode) {
    return { nodes, edges, converted: false };
  }

  const kafkaId = `kafka-async-${Date.now().toString(36)}`;
  const workerId = `worker-async-${Date.now().toString(36)}`;
  const kafkaCfg = cloneDefaultConfig('kafka_cluster');
  const workerCfg = cloneDefaultConfig('worker_server');

  const midX = Math.round((appNode.position.x + dbNode.position.x) / 2);
  const asyncY = Math.max(appNode.position.y, dbNode.position.y) + 180;

  const kafkaNode: InfraNode = {
    id: kafkaId,
    type: 'kafka_cluster',
    position: { x: midX - 130, y: asyncY },
    data: {
      id: kafkaId,
      name: 'Async Event Kafka',
      type: 'kafka_cluster',
      config: kafkaCfg,
      healthStatus: 'healthy',
      capacityRps: calculateNodeCapacityRps('kafka_cluster', kafkaCfg),
      estimatedMonthlyCost: calculateNodeMonthlyCost('kafka_cluster', kafkaCfg).monthlyCost,
    },
  };

  const workerNode: InfraNode = {
    id: workerId,
    type: 'worker_server',
    position: { x: midX + 150, y: asyncY },
    data: {
      id: workerId,
      name: 'Async DB Consumers',
      type: 'worker_server',
      config: workerCfg,
      healthStatus: 'healthy',
      capacityRps: calculateNodeCapacityRps('worker_server', workerCfg),
      estimatedMonthlyCost: calculateNodeMonthlyCost('worker_server', workerCfg).monthlyCost,
    },
  };

  // Remove direct app -> db edge if present and replace with app -> kafka -> worker -> db
  const nextEdges = edges.filter(
    (e) => !(e.source === appNode.id && e.target === dbNode.id)
  );
  nextEdges.push(
    { id: `e-${appNode.id}-${kafkaId}`, source: appNode.id, target: kafkaId },
    { id: `e-${kafkaId}-${workerId}`, source: kafkaId, target: workerId },
    { id: `e-${workerId}-${dbNode.id}`, source: workerId, target: dbNode.id }
  );

  return {
    nodes: [...nodes, kafkaNode, workerNode],
    edges: nextEdges,
    converted: true,
  };
}
