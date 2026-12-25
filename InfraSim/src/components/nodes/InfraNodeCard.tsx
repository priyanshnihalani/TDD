import React, { memo, useEffect, useMemo } from 'react';
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import {
  Activity,
  Cpu,
  Database,
  GitFork,
  Globe,
  Layers,
  MessageSquare,
  Monitor,
  Radio,
  Server,
  Shield,
  Share2,
  Workflow,
  Zap,
  AlertTriangle,
} from 'lucide-react';
import type {
  ApiProtocolConfig,
  AppServerConfig,
  BullMqConfig,
  CdnConfig,
  ClientBrowserConfig,
  ComponentType,
  GcpPubSubConfig,
  InfraNodeData,
  KafkaClusterConfig,
  LoadBalancerConfig,
  MessageQueueConfig,
  PatternNodeConfig,
  PostgresDbConfig,
  RabbitMqConfig,
  RedisCacheConfig,
  RedisStreamsConfig,
  WorkerServerConfig,
} from '@shared/types';
import { COMPONENT_CATALOG } from '@shared/validators';
import { useArchitectureStore } from '@/stores/architectureStore';

const ICON_MAP: Record<ComponentType, React.ComponentType<{ className?: string }>> = {
  client_browser: Monitor,
  cdn: Globe,
  load_balancer: GitFork,
  app_server: Server,
  redis_cache: Zap,
  postgres_db: Database,
  message_queue: Layers,
  worker_server: Cpu,
  api_protocol: Share2,
  kafka_cluster: Activity,
  rabbitmq_broker: MessageSquare,
  gcp_pubsub: Radio,
  bullmq_queue: Workflow,
  redis_streams: Layers,
  pattern_node: Shield,
};

const ACCENT_MAP: Record<ComponentType, string> = {
  client_browser: 'text-slate-700 bg-slate-100 border-slate-300',
  cdn: 'text-sky-600 bg-sky-50 border-sky-200',
  load_balancer: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  app_server: 'text-blue-600 bg-blue-50 border-blue-200',
  redis_cache: 'text-rose-600 bg-rose-50 border-rose-200',
  postgres_db: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  message_queue: 'text-amber-600 bg-amber-50 border-amber-200',
  worker_server: 'text-violet-600 bg-violet-50 border-violet-200',
  api_protocol: 'text-cyan-600 bg-cyan-50 border-cyan-200',
  kafka_cluster: 'text-orange-600 bg-orange-50 border-orange-200',
  rabbitmq_broker: 'text-amber-700 bg-amber-50 border-amber-200',
  gcp_pubsub: 'text-blue-700 bg-blue-50 border-blue-200',
  bullmq_queue: 'text-pink-600 bg-pink-50 border-pink-200',
  redis_streams: 'text-red-600 bg-red-50 border-red-200',
  pattern_node: 'text-slate-700 bg-slate-100 border-slate-300',
};

function getConfigSummary(data: InfraNodeData): string {
  switch (data.type) {
    case 'client_browser': {
      const c = data.config as ClientBrowserConfig;
      return `${c.clientType.replace('_', ' ')} · ${c.concurrentUsers.toLocaleString()} users`;
    }
    case 'cdn': {
      const c = data.config as CdnConfig;
      return `${Math.round(c.cacheHitRatio * 100)}% hit · ${c.bandwidthGbps} Gbps`;
    }
    case 'load_balancer': {
      const c = data.config as LoadBalancerConfig;
      return `${c.instances} inst · ${c.algorithm.replace(/_/g, ' ')}`;
    }
    case 'app_server': {
      const c = data.config as AppServerConfig;
      const replicas = data.liveMetrics?.activeReplicas ?? c.replicas;
      return `${replicas}× ${c.instanceType} · ${c.cpuCores} vCPU`;
    }
    case 'redis_cache': {
      const c = data.config as RedisCacheConfig;
      return `${Math.round(c.cacheHitRatio * 100)}% hit · ${c.memorySizeGb} GB`;
    }
    case 'postgres_db': {
      const c = data.config as PostgresDbConfig;
      return `${c.maxQps} QPS · ${c.readReplicas} replica(s)`;
    }
    case 'message_queue': {
      const c = data.config as MessageQueueConfig;
      return `${c.queueType} · ${c.messageProcessingRate}/s`;
    }
    case 'worker_server': {
      const c = data.config as WorkerServerConfig;
      return `${c.workers} workers · ${c.processingTimeMs}ms`;
    }
    case 'api_protocol': {
      const c = data.config as ApiProtocolConfig;
      return `${c.protocol.toUpperCase()} · ${c.serialization} · ${c.networkLatencyMs}ms`;
    }
    case 'kafka_cluster': {
      const c = data.config as KafkaClusterConfig;
      return `${c.brokers} brokers · ${c.partitions} part · ack=${c.ackMode}`;
    }
    case 'rabbitmq_broker': {
      const c = data.config as RabbitMqConfig;
      return `${c.exchangeType} · ${c.consumers} cons · prefetch=${c.prefetchCount}`;
    }
    case 'gcp_pubsub': {
      const c = data.config as GcpPubSubConfig;
      return `${c.deliveryMode} · ${c.subscribers} subs · ack=${c.ackDeadlineSec}s`;
    }
    case 'bullmq_queue': {
      const c = data.config as BullMqConfig;
      return `${c.workers}×${c.workerConcurrency} conc · ${c.backoffStrategy}`;
    }
    case 'redis_streams': {
      const c = data.config as RedisStreamsConfig;
      return `${c.consumerGroups} grp · ${c.consumers} cons · PEL=${c.pendingEntryLimit}`;
    }
    case 'pattern_node': {
      const c = data.config as PatternNodeConfig;
      return `${c.category} · ${c.patternKind.replace(/_/g, ' ')}`;
    }
  }
}

export const InfraNodeCard = memo(function InfraNodeCard({ id, data, selected }: NodeProps) {
  const nodeData = data as unknown as InfraNodeData;
  const updateNodeInternals = useUpdateNodeInternals();
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, updateNodeInternals]);

  const allValidationIssues = useArchitectureStore((s) => s.validationIssues);
  const validationIssues = useMemo(
    () => allValidationIssues.filter((issue) => issue.nodeId === id),
    [allValidationIssues, id]
  );
  const hasError = validationIssues.some((i) => i.severity === 'error');
  const hasWarning = validationIssues.some((i) => i.severity === 'warning');

  const Icon = ICON_MAP[nodeData.type];
  const catalogDef = COMPONENT_CATALOG[nodeData.type];

  const health = nodeData.healthStatus;
  const borderClass =
    health === 'failed' || health === 'overloaded'
      ? 'border-red-500 ring-2 ring-red-100'
      : health === 'degraded'
        ? 'border-amber-400 ring-2 ring-amber-50'
        : selected
          ? 'border-blue-600 ring-2 ring-blue-100'
          : hasError
            ? 'border-red-400'
            : 'border-slate-200 hover:border-slate-300';

  const healthDotClass =
    health === 'failed'
      ? 'bg-red-600'
      : health === 'overloaded'
        ? 'bg-red-500 animate-pulse'
        : health === 'degraded'
          ? 'bg-amber-500'
          : 'bg-emerald-500';

  return (
    <div
      className={`w-[232px] rounded-lg border bg-white shadow-sm transition-all ${borderClass}`}
    >
      <Handle type="source" position={Position.Left} id="left" />
      <Handle type="source" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Bottom} id="bottom" />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${ACCENT_MAP[nodeData.type]}`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-900">
              {nodeData.name}
            </div>
            <div className="text-[10px] font-medium text-slate-500">
              {catalogDef.label}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 pt-0.5">
          {(hasError || hasWarning) && (
            <span
              title={validationIssues.map((i) => i.message).join('\n')}
              className={hasError ? 'text-red-500' : 'text-amber-500'}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
          )}
          <span
            title={`Status: ${health}`}
            className={`h-2 w-2 rounded-full ${healthDotClass}`}
          />
        </div>
      </div>

      {/* Body */}
      <div className="px-3 py-2 space-y-1.5">
        <div className="text-[11px] text-slate-600 truncate">
          {getConfigSummary(nodeData)}
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-slate-500">
            Cap: <strong className="text-slate-800">{nodeData.capacityRps.toLocaleString()}</strong> rps
          </span>
          <span className="text-slate-700 font-medium">
            ${nodeData.estimatedMonthlyCost.toFixed(0)}/mo
          </span>
        </div>

        {/* Live Simulation Overlay */}
        {nodeData.liveMetrics && (
          <div className="mt-1.5 rounded border border-slate-100 bg-slate-50 px-2 py-1.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-slate-500">RPS</span>
              <span className="font-semibold text-slate-800">
                {Math.round(nodeData.liveMetrics.processedRps)} / {Math.round(nodeData.liveMetrics.incomingRps)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-slate-500">CPU</span>
              <span
                className={`font-semibold ${
                  nodeData.liveMetrics.cpuUtilization > 85
                    ? 'text-red-600'
                    : nodeData.liveMetrics.cpuUtilization > 65
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {nodeData.liveMetrics.cpuUtilization.toFixed(0)}%
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all duration-200 ${
                  nodeData.liveMetrics.cpuUtilization > 85
                    ? 'bg-red-500'
                    : nodeData.liveMetrics.cpuUtilization > 65
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, nodeData.liveMetrics.cpuUtilization)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>Lat: {nodeData.liveMetrics.latencyMs.toFixed(1)}ms</span>
              {nodeData.liveMetrics.queueDepth !== undefined && (
                <span>Q: {Math.round(nodeData.liveMetrics.queueDepth)}</span>
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
});
