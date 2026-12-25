import { Copy, Trash2, X, AlertCircle, AlertTriangle } from 'lucide-react';
import type {
  ApiProtocolConfig,
  AppServerConfig,
  BullMqConfig,
  CdnConfig,
  ClientBrowserConfig,
  DistributedPatternKind,
  GcpPubSubConfig,
  GrpcMode,
  KafkaClusterConfig,
  LoadBalancerAlgorithm,
  LoadBalancerConfig,
  MessageQueueConfig,
  PatternNodeConfig,
  PostgresDbConfig,
  ProtocolType,
  RabbitMqConfig,
  RedisCacheConfig,
  RedisStreamsConfig,
  SerializationFormat,
  WorkerServerConfig,
} from '@shared/types';
import { COMPONENT_CATALOG } from '@shared/validators';
import { useArchitectureStore } from '@/stores/architectureStore';

function NumberField({
  label,
  value,
  min = 0,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-medium text-slate-700">{label}</label>
        {unit && <span className="text-[11px] font-mono text-slate-400">{unit}</span>}
      </div>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) onChange(parsed);
        }}
        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between cursor-pointer py-1">
      <span className="text-xs font-medium text-slate-700">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
      />
    </label>
  );
}

export function NodeConfigPanel() {
  const selectedNodeId = useArchitectureStore((s) => s.selectedNodeId);
  const nodes = useArchitectureStore((s) => s.nodes);
  const validationIssues = useArchitectureStore((s) => s.validationIssues);
  const setSelectedNodeId = useArchitectureStore((s) => s.setSelectedNodeId);
  const updateNodeName = useArchitectureStore((s) => s.updateNodeName);
  const updateNodeRegion = useArchitectureStore((s) => s.updateNodeRegion);
  const updateNodeConfig = useArchitectureStore((s) => s.updateNodeConfig);
  const duplicateNode = useArchitectureStore((s) => s.duplicateNode);
  const deleteNode = useArchitectureStore((s) => s.deleteNode);

  const node = nodes.find((n) => n.id === selectedNodeId);
  if (!node) return null;

  const nodeIssues = validationIssues.filter((i) => i.nodeId === node.id);
  const catalogDef = COMPONENT_CATALOG[node.data.type];

  const renderFields = () => {
    switch (node.data.type) {
      case 'client_browser': {
        const c = node.data.config as ClientBrowserConfig;
        return (
          <>
            <SelectField
              label="Client Type"
              value={c.clientType}
              options={[
                { value: 'web_browser', label: 'Web Browser' },
                { value: 'mobile_app', label: 'Mobile App (iOS / Android)' },
                { value: 'api_client', label: 'External API / Webhook Client' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, {
                  clientType: v as ClientBrowserConfig['clientType'],
                })
              }
            />
            <NumberField
              label="Concurrent Users"
              value={c.concurrentUsers}
              min={1}
              step={100}
              onChange={(v) => updateNodeConfig(node.id, { concurrentUsers: Math.max(1, v) })}
            />
          </>
        );
      }

      case 'load_balancer': {
        const c = node.data.config as LoadBalancerConfig;
        return (
          <>
            <SelectField
              label="Algorithm"
              value={c.algorithm}
              options={[
                { value: 'round_robin', label: 'Round Robin' },
                { value: 'least_connections', label: 'Least Connections' },
                { value: 'weighted_round_robin', label: 'Weighted Round Robin' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { algorithm: v as LoadBalancerAlgorithm })
              }
            />
            <NumberField
              label="Instances"
              value={c.instances}
              min={1}
              max={16}
              onChange={(v) => updateNodeConfig(node.id, { instances: Math.max(1, Math.round(v)) })}
            />
            <NumberField
              label="Max Connections"
              value={c.maxConnections}
              min={100}
              step={500}
              onChange={(v) => updateNodeConfig(node.id, { maxConnections: v })}
            />
            <NumberField
              label="Timeout"
              value={c.timeoutMs}
              min={100}
              step={100}
              unit="ms"
              onChange={(v) => updateNodeConfig(node.id, { timeoutMs: v })}
            />
            <NumberField
              label="Health Check Interval"
              value={c.healthCheckIntervalSec}
              min={1}
              unit="sec"
              onChange={(v) => updateNodeConfig(node.id, { healthCheckIntervalSec: v })}
            />
            <ToggleField
              label="Enable Health Checks"
              checked={c.healthCheckEnabled}
              onChange={(v) => updateNodeConfig(node.id, { healthCheckEnabled: v })}
            />
          </>
        );
      }

      case 'app_server': {
        const c = node.data.config as AppServerConfig;
        return (
          <>
            <SelectField
              label="Instance Type"
              value={c.instanceType}
              options={[
                { value: 'small', label: 'Small (2 vCPU, 4 GB)' },
                { value: 'medium', label: 'Medium (4 vCPU, 8 GB)' },
                { value: 'large', label: 'Large (8 vCPU, 16 GB)' },
                { value: 'xlarge', label: 'XLarge (16 vCPU, 32 GB)' },
              ]}
              onChange={(v) => {
                const presets: Record<string, { cpuCores: number; ramGb: number; maxRps: number }> = {
                  small: { cpuCores: 2, ramGb: 4, maxRps: 300 },
                  medium: { cpuCores: 4, ramGb: 8, maxRps: 600 },
                  large: { cpuCores: 8, ramGb: 16, maxRps: 1200 },
                  xlarge: { cpuCores: 16, ramGb: 32, maxRps: 2400 },
                };
                updateNodeConfig(node.id, {
                  instanceType: v as AppServerConfig['instanceType'],
                  ...presets[v],
                });
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="CPU Cores"
                value={c.cpuCores}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { cpuCores: v })}
              />
              <NumberField
                label="RAM"
                value={c.ramGb}
                min={1}
                unit="GB"
                onChange={(v) => updateNodeConfig(node.id, { ramGb: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Max RPS / Replica"
                value={c.maxRps}
                min={10}
                step={50}
                onChange={(v) => updateNodeConfig(node.id, { maxRps: v })}
              />
              <NumberField
                label="Proc. Time"
                value={c.processingTimeMs}
                min={1}
                unit="ms"
                onChange={(v) => updateNodeConfig(node.id, { processingTimeMs: v })}
              />
            </div>
            <NumberField
              label="Max Concurrent Requests"
              value={c.maxConcurrentRequests}
              min={10}
              step={25}
              onChange={(v) => updateNodeConfig(node.id, { maxConcurrentRequests: v })}
            />
            <NumberField
              label="Replicas"
              value={c.replicas}
              min={1}
              max={64}
              onChange={(v) => updateNodeConfig(node.id, { replicas: Math.max(1, Math.round(v)) })}
            />
            <div className="border-t border-slate-100 pt-2 mt-2 space-y-2">
              <ToggleField
                label="Horizontal Auto-Scaling"
                checked={c.autoScalingEnabled}
                onChange={(v) => updateNodeConfig(node.id, { autoScalingEnabled: v })}
              />
              {c.autoScalingEnabled && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label="Min Replicas"
                      value={c.minReplicas}
                      min={1}
                      onChange={(v) => updateNodeConfig(node.id, { minReplicas: Math.round(v) })}
                    />
                    <NumberField
                      label="Max Replicas"
                      value={c.maxReplicas}
                      min={1}
                      onChange={(v) => updateNodeConfig(node.id, { maxReplicas: Math.round(v) })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label="Scale-Up CPU"
                      value={c.cpuScalingThreshold}
                      min={10}
                      max={99}
                      unit="%"
                      onChange={(v) => updateNodeConfig(node.id, { cpuScalingThreshold: v })}
                    />
                    <NumberField
                      label="Scale-Down CPU"
                      value={c.scaleDownThreshold}
                      min={5}
                      max={90}
                      unit="%"
                      onChange={(v) => updateNodeConfig(node.id, { scaleDownThreshold: v })}
                    />
                  </div>
                  <NumberField
                    label="Cooldown Period"
                    value={c.scalingCooldownSec}
                    min={1}
                    unit="sec"
                    onChange={(v) => updateNodeConfig(node.id, { scalingCooldownSec: v })}
                  />
                </>
              )}
            </div>
          </>
        );
      }

      case 'redis_cache': {
        const c = node.data.config as RedisCacheConfig;
        return (
          <>
            <SelectField
              label="Instance Size"
              value={c.instanceSize}
              options={[
                { value: 'cache.t3.micro', label: 'cache.t3.micro (1 GB)' },
                { value: 'cache.t3.small', label: 'cache.t3.small (4 GB)' },
                { value: 'cache.r6g.large', label: 'cache.r6g.large (16 GB)' },
                { value: 'cache.r6g.xlarge', label: 'cache.r6g.xlarge (32 GB)' },
              ]}
              onChange={(v) => {
                const memMap: Record<string, number> = {
                  'cache.t3.micro': 1,
                  'cache.t3.small': 4,
                  'cache.r6g.large': 16,
                  'cache.r6g.xlarge': 32,
                };
                updateNodeConfig(node.id, {
                  instanceSize: v as RedisCacheConfig['instanceSize'],
                  memorySizeGb: memMap[v],
                });
              }}
            />
            <NumberField
              label="Memory Size"
              value={c.memorySizeGb}
              min={0.5}
              step={0.5}
              unit="GB"
              onChange={(v) => updateNodeConfig(node.id, { memorySizeGb: v })}
            />
            <NumberField
              label="Cache Hit Ratio"
              value={c.cacheHitRatio}
              min={0}
              max={0.99}
              step={0.05}
              unit="0–0.99"
              onChange={(v) => updateNodeConfig(node.id, { cacheHitRatio: v })}
            />
            <NumberField
              label="Default TTL"
              value={c.ttlSec}
              min={1}
              step={30}
              unit="sec"
              onChange={(v) => updateNodeConfig(node.id, { ttlSec: v })}
            />
            <NumberField
              label="Max Connections"
              value={c.maxConnections}
              min={100}
              step={500}
              onChange={(v) => updateNodeConfig(node.id, { maxConnections: v })}
            />
          </>
        );
      }

      case 'postgres_db': {
        const c = node.data.config as PostgresDbConfig;
        return (
          <>
            <SelectField
              label="Instance Size"
              value={c.instanceSize}
              options={[
                { value: 'db.t3.small', label: 'db.t3.small (2 vCPU, 4 GB)' },
                { value: 'db.m6i.large', label: 'db.m6i.large (4 vCPU, 16 GB)' },
                { value: 'db.r6i.xlarge', label: 'db.r6i.xlarge (8 vCPU, 32 GB)' },
                { value: 'db.r6i.2xlarge', label: 'db.r6i.2xlarge (16 vCPU, 64 GB)' },
              ]}
              onChange={(v) => {
                const map: Record<string, { cpuCores: number; ramGb: number; maxQps: number }> = {
                  'db.t3.small': { cpuCores: 2, ramGb: 4, maxQps: 600 },
                  'db.m6i.large': { cpuCores: 4, ramGb: 16, maxQps: 1500 },
                  'db.r6i.xlarge': { cpuCores: 8, ramGb: 32, maxQps: 3200 },
                  'db.r6i.2xlarge': { cpuCores: 16, ramGb: 64, maxQps: 6000 },
                };
                updateNodeConfig(node.id, {
                  instanceSize: v as PostgresDbConfig['instanceSize'],
                  ...map[v],
                });
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="CPU Cores"
                value={c.cpuCores}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { cpuCores: v })}
              />
              <NumberField
                label="RAM"
                value={c.ramGb}
                min={1}
                unit="GB"
                onChange={(v) => updateNodeConfig(node.id, { ramGb: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Max QPS"
                value={c.maxQps}
                min={10}
                step={100}
                onChange={(v) => updateNodeConfig(node.id, { maxQps: v })}
              />
              <NumberField
                label="Max Connections"
                value={c.maxConnections}
                min={10}
                step={25}
                onChange={(v) => updateNodeConfig(node.id, { maxConnections: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Read Replicas"
                value={c.readReplicas}
                min={0}
                max={10}
                onChange={(v) => updateNodeConfig(node.id, { readReplicas: Math.max(0, Math.round(v)) })}
              />
              <NumberField
                label="Storage"
                value={c.storageCapacityGb}
                min={10}
                step={50}
                unit="GB"
                onChange={(v) => updateNodeConfig(node.id, { storageCapacityGb: v })}
              />
            </div>
            <NumberField
              label="Read/Write Ratio (Read Fraction)"
              value={c.readWriteRatio}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => updateNodeConfig(node.id, { readWriteRatio: v })}
            />
            <SelectField
              label="Replication Consistency Mode"
              value={c.consistencyMode ?? 'eventual'}
              options={[
                { value: 'eventual', label: 'Eventual (Read Replicas Offload Reads)' },
                { value: 'strong', label: 'Strong (All Reads Hit Primary)' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, {
                  consistencyMode: v as PostgresDbConfig['consistencyMode'],
                })
              }
            />
          </>
        );
      }

      case 'message_queue': {
        const c = node.data.config as MessageQueueConfig;
        return (
          <>
            <SelectField
              label="Queue Type"
              value={c.queueType}
              options={[
                { value: 'standard', label: 'Standard Queue' },
                { value: 'fifo', label: 'FIFO Ordered Queue' },
                { value: 'kafka_topic', label: 'Kafka Partitioned Topic' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { queueType: v as MessageQueueConfig['queueType'] })
              }
            />
            <NumberField
              label="Max Queue Size"
              value={c.maxQueueSize}
              min={100}
              step={1000}
              onChange={(v) => updateNodeConfig(node.id, { maxQueueSize: v })}
            />
            <NumberField
              label="Processing Rate"
              value={c.messageProcessingRate}
              min={10}
              step={100}
              unit="msg/s"
              onChange={(v) => updateNodeConfig(node.id, { messageProcessingRate: v })}
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Workers"
                value={c.workers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { workers: Math.round(v) })}
              />
              <NumberField
                label="Retry Limit"
                value={c.retryLimit}
                min={0}
                onChange={(v) => updateNodeConfig(node.id, { retryLimit: Math.round(v) })}
              />
            </div>
            <ToggleField
              label="Dead-Letter Queue (DLQ)"
              checked={c.dlqEnabled}
              onChange={(v) => updateNodeConfig(node.id, { dlqEnabled: v })}
            />
          </>
        );
      }

      case 'worker_server': {
        const c = node.data.config as WorkerServerConfig;
        return (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="CPU Cores"
                value={c.cpuCores}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { cpuCores: v })}
              />
              <NumberField
                label="RAM"
                value={c.ramGb}
                min={1}
                unit="GB"
                onChange={(v) => updateNodeConfig(node.id, { ramGb: v })}
              />
            </div>
            <NumberField
              label="Worker Threads"
              value={c.workers}
              min={1}
              onChange={(v) => updateNodeConfig(node.id, { workers: Math.round(v) })}
            />
            <NumberField
              label="Processing Time / Job"
              value={c.processingTimeMs}
              min={1}
              unit="ms"
              onChange={(v) => updateNodeConfig(node.id, { processingTimeMs: v })}
            />
            <NumberField
              label="Max Concurrent Jobs"
              value={c.maxConcurrentJobs}
              min={1}
              onChange={(v) => updateNodeConfig(node.id, { maxConcurrentJobs: v })}
            />
          </>
        );
      }

      case 'cdn': {
        const c = node.data.config as CdnConfig;
        return (
          <>
            <SelectField
              label="Geographic Distribution"
              value={c.geoDistribution}
              options={[
                { value: 'single_region', label: 'Single Region' },
                { value: 'multi_region', label: 'Multi-Region' },
                { value: 'global_edge', label: 'Global Edge Network' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, {
                  geoDistribution: v as CdnConfig['geoDistribution'],
                })
              }
            />
            <NumberField
              label="Cache Hit Ratio"
              value={c.cacheHitRatio}
              min={0}
              max={0.99}
              step={0.05}
              unit="0–0.99"
              onChange={(v) => updateNodeConfig(node.id, { cacheHitRatio: v })}
            />
            <NumberField
              label="Bandwidth Capacity"
              value={c.bandwidthGbps}
              min={1}
              unit="Gbps"
              onChange={(v) => updateNodeConfig(node.id, { bandwidthGbps: v })}
            />
            <NumberField
              label="Cache TTL"
              value={c.cacheTtlSec}
              min={10}
              step={60}
              unit="sec"
              onChange={(v) => updateNodeConfig(node.id, { cacheTtlSec: v })}
            />
          </>
        );
      }

      case 'api_protocol': {
        const c = node.data.config as ApiProtocolConfig;
        return (
          <>
            <SelectField
              label="Protocol"
              value={c.protocol}
              options={[
                { value: 'rest', label: 'REST (HTTP/1.1 or Keep-Alive)' },
                { value: 'grpc', label: 'gRPC (HTTP/2 + Protobuf)' },
                { value: 'graphql', label: 'GraphQL' },
                { value: 'websocket', label: 'WebSockets (Persistent)' },
                { value: 'sse', label: 'Server-Sent Events (SSE)' },
                { value: 'long_polling', label: 'HTTP Long Polling' },
              ]}
              onChange={(v) => {
                const proto = v as ProtocolType;
                updateNodeConfig(node.id, {
                  protocol: proto,
                  serialization: proto === 'grpc' ? 'protobuf' : 'json',
                  streamingEnabled: proto === 'websocket' || proto === 'sse',
                });
              }}
            />
            <SelectField
              label="Serialization Format"
              value={c.serialization}
              options={[
                { value: 'json', label: 'JSON' },
                { value: 'protobuf', label: 'Protocol Buffers' },
                { value: 'msgpack', label: 'MessagePack' },
                { value: 'text', label: 'Plain Text' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { serialization: v as SerializationFormat })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Req Payload"
                value={c.requestPayloadKb}
                min={0.5}
                step={1}
                unit="KB"
                onChange={(v) => updateNodeConfig(node.id, { requestPayloadKb: v })}
              />
              <NumberField
                label="Resp Payload"
                value={c.responsePayloadKb}
                min={0.5}
                step={2}
                unit="KB"
                onChange={(v) => updateNodeConfig(node.id, { responsePayloadKb: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Net Latency"
                value={c.networkLatencyMs}
                min={1}
                unit="ms"
                onChange={(v) => updateNodeConfig(node.id, { networkLatencyMs: v })}
              />
              <NumberField
                label="Timeout"
                value={c.timeoutMs}
                min={100}
                step={500}
                unit="ms"
                onChange={(v) => updateNodeConfig(node.id, { timeoutMs: v })}
              />
            </div>
            <NumberField
              label="Max Concurrent Connections"
              value={c.maxConcurrentConnections}
              min={100}
              step={500}
              onChange={(v) => updateNodeConfig(node.id, { maxConcurrentConnections: v })}
            />
            <ToggleField
              label="Compression Enabled"
              checked={c.compressionEnabled}
              onChange={(v) => updateNodeConfig(node.id, { compressionEnabled: v })}
            />
            <ToggleField
              label="Connection Reuse"
              checked={c.connectionReuse}
              onChange={(v) => updateNodeConfig(node.id, { connectionReuse: v })}
            />
            {c.protocol === 'grpc' && (
              <>
                <SelectField
                  label="gRPC Streaming Mode"
                  value={c.grpcMode ?? 'unary'}
                  options={[
                    { value: 'unary', label: 'Unary RPC' },
                    { value: 'server_streaming', label: 'Server Streaming' },
                    { value: 'client_streaming', label: 'Client Streaming' },
                    { value: 'bidirectional_streaming', label: 'Bidirectional Streaming' },
                  ]}
                  onChange={(v) => updateNodeConfig(node.id, { grpcMode: v as GrpcMode })}
                />
                <ToggleField
                  label="HTTP/2 Multiplexing"
                  checked={c.http2Multiplexing ?? true}
                  onChange={(v) => updateNodeConfig(node.id, { http2Multiplexing: v })}
                />
              </>
            )}
            {c.protocol === 'rest' && (
              <ToggleField
                label="HTTP Keep-Alive"
                checked={c.httpKeepAlive ?? true}
                onChange={(v) => updateNodeConfig(node.id, { httpKeepAlive: v })}
              />
            )}
          </>
        );
      }

      case 'kafka_cluster': {
        const c = node.data.config as KafkaClusterConfig;
        return (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Brokers"
                value={c.brokers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { brokers: Math.max(1, Math.round(v)) })}
              />
              <NumberField
                label="Partitions"
                value={c.partitions}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { partitions: Math.max(1, Math.round(v)) })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Replication Factor"
                value={c.replicationFactor}
                min={1}
                max={c.brokers}
                onChange={(v) => updateNodeConfig(node.id, { replicationFactor: Math.max(1, Math.round(v)) })}
              />
              <NumberField
                label="Consumers"
                value={c.consumers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { consumers: Math.max(1, Math.round(v)) })}
              />
            </div>
            <NumberField
              label="Producer Throughput"
              value={c.producerThroughputRps}
              min={100}
              step={500}
              unit="msg/s"
              onChange={(v) => updateNodeConfig(node.id, { producerThroughputRps: v })}
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Batch Size"
                value={c.batchSize}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { batchSize: v })}
              />
              <NumberField
                label="Cons. Proc. Time"
                value={c.consumerProcessingTimeMs}
                min={1}
                unit="ms"
                onChange={(v) => updateNodeConfig(node.id, { consumerProcessingTimeMs: v })}
              />
            </div>
            <SelectField
              label="Ack Mode"
              value={c.ackMode}
              options={[
                { value: '0', label: 'acks=0 (Fire & Forget)' },
                { value: '1', label: 'acks=1 (Leader Ack)' },
                { value: 'all', label: 'acks=all (ISR Quorum)' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { ackMode: v as KafkaClusterConfig['ackMode'] })
              }
            />
          </>
        );
      }

      case 'rabbitmq_broker': {
        const c = node.data.config as RabbitMqConfig;
        return (
          <>
            <SelectField
              label="Exchange Type"
              value={c.exchangeType}
              options={[
                { value: 'direct', label: 'Direct' },
                { value: 'fanout', label: 'Fanout' },
                { value: 'topic', label: 'Topic' },
                { value: 'headers', label: 'Headers' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { exchangeType: v as RabbitMqConfig['exchangeType'] })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Queues"
                value={c.queueCount}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { queueCount: Math.max(1, Math.round(v)) })}
              />
              <NumberField
                label="Consumers"
                value={c.consumers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { consumers: Math.max(1, Math.round(v)) })}
              />
            </div>
            <NumberField
              label="Prefetch Count"
              value={c.prefetchCount}
              min={1}
              onChange={(v) => updateNodeConfig(node.id, { prefetchCount: v })}
            />
            <ToggleField
              label="Consumer Ack Required"
              checked={c.ackRequired}
              onChange={(v) => updateNodeConfig(node.id, { ackRequired: v })}
            />
            <ToggleField
              label="Durable Queues"
              checked={c.durableQueues}
              onChange={(v) => updateNodeConfig(node.id, { durableQueues: v })}
            />
            <ToggleField
              label="Dead-Letter Exchange"
              checked={c.deadLetterExchange}
              onChange={(v) => updateNodeConfig(node.id, { deadLetterExchange: v })}
            />
          </>
        );
      }

      case 'gcp_pubsub': {
        const c = node.data.config as GcpPubSubConfig;
        return (
          <>
            <SelectField
              label="Delivery Mode"
              value={c.deliveryMode}
              options={[
                { value: 'pull', label: 'Pull Subscription' },
                { value: 'push', label: 'Push Endpoint' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, { deliveryMode: v as GcpPubSubConfig['deliveryMode'] })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Topics"
                value={c.topics}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { topics: Math.round(v) })}
              />
              <NumberField
                label="Subscribers"
                value={c.subscribers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { subscribers: Math.round(v) })}
              />
            </div>
            <NumberField
              label="Ack Deadline"
              value={c.ackDeadlineSec}
              min={10}
              max={600}
              unit="sec"
              onChange={(v) => updateNodeConfig(node.id, { ackDeadlineSec: v })}
            />
            <ToggleField
              label="Dead-Letter Topic"
              checked={c.deadLetterTopic}
              onChange={(v) => updateNodeConfig(node.id, { deadLetterTopic: v })}
            />
          </>
        );
      }

      case 'bullmq_queue': {
        const c = node.data.config as BullMqConfig;
        return (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Workers"
                value={c.workers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { workers: Math.round(v) })}
              />
              <NumberField
                label="Concurrency / Worker"
                value={c.workerConcurrency}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { workerConcurrency: Math.round(v) })}
              />
            </div>
            <SelectField
              label="Backoff Strategy"
              value={c.backoffStrategy}
              options={[
                { value: 'exponential', label: 'Exponential Backoff' },
                { value: 'fixed', label: 'Fixed Delay' },
              ]}
              onChange={(v) =>
                updateNodeConfig(node.id, {
                  backoffStrategy: v as BullMqConfig['backoffStrategy'],
                })
              }
            />
            <NumberField
              label="Retry Attempts"
              value={c.retryAttempts}
              min={0}
              onChange={(v) => updateNodeConfig(node.id, { retryAttempts: Math.round(v) })}
            />
            <NumberField
              label="Delayed Jobs Ratio"
              value={c.delayedJobsRatio}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => updateNodeConfig(node.id, { delayedJobsRatio: v })}
            />
            <ToggleField
              label="Job Priority Enabled"
              checked={c.jobPriorityEnabled}
              onChange={(v) => updateNodeConfig(node.id, { jobPriorityEnabled: v })}
            />
          </>
        );
      }

      case 'redis_streams': {
        const c = node.data.config as RedisStreamsConfig;
        return (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Consumer Groups"
                value={c.consumerGroups}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { consumerGroups: Math.round(v) })}
              />
              <NumberField
                label="Consumers"
                value={c.consumers}
                min={1}
                onChange={(v) => updateNodeConfig(node.id, { consumers: Math.round(v) })}
              />
            </div>
            <NumberField
              label="Batch Size (XREADGROUP)"
              value={c.batchSize}
              min={1}
              onChange={(v) => updateNodeConfig(node.id, { batchSize: v })}
            />
            <NumberField
              label="Pending Entry Limit (PEL)"
              value={c.pendingEntryLimit}
              min={100}
              step={500}
              onChange={(v) => updateNodeConfig(node.id, { pendingEntryLimit: v })}
            />
          </>
        );
      }

      case 'pattern_node': {
        const c = node.data.config as PatternNodeConfig;
        return (
          <>
            <SelectField
              label="Pattern"
              value={c.patternKind}
              options={[
                { value: 'circuit_breaker', label: 'Circuit Breaker (Resilience)' },
                { value: 'retry_backoff', label: 'Retry w/ Exp. Backoff (Resilience)' },
                { value: 'rate_limiter', label: 'Rate Limiter (Resilience)' },
                { value: 'bulkhead', label: 'Bulkhead Isolation (Resilience)' },
                { value: 'load_shedding', label: 'Load Shedding (Resilience)' },
                { value: 'cqrs', label: 'CQRS (Data)' },
                { value: 'db_sharding', label: 'Database Sharding (Data)' },
                { value: 'read_write_splitting', label: 'Read/Write Splitting (Data)' },
                { value: 'transactional_outbox', label: 'Transactional Outbox (Data)' },
                { value: 'saga', label: 'Saga Pattern (Data)' },
                { value: 'api_gateway', label: 'API Gateway (Integration)' },
                { value: 'bff', label: 'Backend for Frontend (Integration)' },
              ]}
              onChange={(v) => {
                const kind = v as DistributedPatternKind;
                const cat =
                  ['cqrs', 'db_sharding', 'read_write_splitting', 'transactional_outbox', 'saga'].includes(kind)
                    ? 'Data'
                    : ['api_gateway', 'bff'].includes(kind)
                      ? 'Integration'
                      : 'Resilience';
                updateNodeConfig(node.id, { patternKind: kind, category: cat });
              }}
            />
            {c.patternKind === 'circuit_breaker' && (
              <>
                <NumberField
                  label="Failure Threshold"
                  value={c.failureThresholdPercent ?? 35}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => updateNodeConfig(node.id, { failureThresholdPercent: v })}
                />
                <NumberField
                  label="Open Duration"
                  value={c.openDurationSec ?? 5}
                  min={1}
                  unit="sec"
                  onChange={(v) => updateNodeConfig(node.id, { openDurationSec: v })}
                />
              </>
            )}
            {(c.patternKind === 'rate_limiter' || c.patternKind === 'load_shedding') && (
              <>
                <NumberField
                  label="Rate Limit"
                  value={c.rateLimitRps ?? 1500}
                  min={50}
                  step={100}
                  unit="rps"
                  onChange={(v) => updateNodeConfig(node.id, { rateLimitRps: v })}
                />
                <NumberField
                  label="Burst Capacity"
                  value={c.burstCapacity ?? 300}
                  min={0}
                  step={50}
                  onChange={(v) => updateNodeConfig(node.id, { burstCapacity: v })}
                />
              </>
            )}
            {c.patternKind === 'db_sharding' && (
              <NumberField
                label="Shard Count"
                value={c.shardCount ?? 4}
                min={2}
                max={32}
                onChange={(v) => updateNodeConfig(node.id, { shardCount: Math.round(v) })}
              />
            )}
            {c.patternKind === 'retry_backoff' && (
              <>
                <NumberField
                  label="Max Attempts"
                  value={c.maxAttempts ?? 3}
                  min={1}
                  max={10}
                  onChange={(v) => updateNodeConfig(node.id, { maxAttempts: Math.round(v) })}
                />
                <NumberField
                  label="Initial Delay"
                  value={c.initialDelayMs ?? 50}
                  min={5}
                  unit="ms"
                  onChange={(v) => updateNodeConfig(node.id, { initialDelayMs: v })}
                />
              </>
            )}
          </>
        );
      }
    }
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {catalogDef.label}
          </div>
          <h3 className="text-sm font-semibold text-slate-900 truncate max-w-[200px]">
            {node.data.name}
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => duplicateNode(node.id)}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            title="Duplicate node"
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => deleteNode(node.id)}
            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
            title="Delete node"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedNodeId(null)}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Close panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] font-medium uppercase text-slate-500">Est. Capacity</div>
            <div className="mt-0.5 text-sm font-semibold font-mono text-slate-900">
              {node.data.capacityRps.toLocaleString()} <span className="text-[11px] font-normal text-slate-500">rps</span>
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
            <div className="text-[10px] font-medium uppercase text-slate-500">Est. Monthly</div>
            <div className="mt-0.5 text-sm font-semibold font-mono text-slate-900">
              ${node.data.estimatedMonthlyCost.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Validation Issues */}
        {nodeIssues.length > 0 && (
          <div className="space-y-1.5">
            {nodeIssues.map((issue) => (
              <div
                key={issue.id}
                className={`flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs ${
                  issue.severity === 'error'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {issue.severity === 'error' ? (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{issue.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Name & Region */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Component Name</label>
          <input
            type="text"
            value={node.data.name}
            onChange={(e) => updateNodeName(node.id, e.target.value)}
            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <SelectField
          label="Cloud Region (Multi-Region)"
          value={node.data.region ?? 'us-east'}
          options={[
            { value: 'us-east', label: 'us-east (Primary)' },
            { value: 'eu-west', label: 'eu-west (+45ms cross-region WAN)' },
            { value: 'ap-south', label: 'ap-south (+45ms cross-region WAN)' },
          ]}
          onChange={(v) => updateNodeRegion(node.id, v as 'us-east' | 'eu-west' | 'ap-south')}
        />

        {/* Config Fields */}
        <div className="space-y-3 border-t border-slate-100 pt-3">{renderFields()}</div>

        {/* Live Metrics if available */}
        {node.data.liveMetrics && (
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Live Node Metrics
            </h4>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Incoming RPS:</span>
                <span>{node.data.liveMetrics.incomingRps.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Processed RPS:</span>
                <span className="text-emerald-700">{node.data.liveMetrics.processedRps.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Failed RPS:</span>
                <span className="text-red-600">{node.data.liveMetrics.failedRps.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">CPU Util:</span>
                <span>{node.data.liveMetrics.cpuUtilization.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Memory Util:</span>
                <span>{node.data.liveMetrics.memoryUtilization.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Avg Latency:</span>
                <span>{node.data.liveMetrics.latencyMs.toFixed(2)} ms</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
