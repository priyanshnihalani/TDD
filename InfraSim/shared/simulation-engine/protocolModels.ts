import type { ApiProtocolConfig, NodeHealthStatus } from '../types';

export interface ProtocolStepOutput {
  processedRps: number;
  droppedRps: number;
  avgLatencyMs: number;
  cpuUtilization: number;
  memoryUtilization: number;
  activeConnections: number;
  connectionPoolUtilization: number;
  healthStatus: NodeHealthStatus;
}

/**
 * Deterministic technology-specific model for API & communication protocols.
 * Assumptions:
 * - Serialization cost scales with payload size and format (JSON > text > msgpack > protobuf).
 * - gRPC benefits from HTTP/2 multiplexing and Protobuf on medium/large payloads or high concurrency,
 *   while small-payload REST with HTTP keep-alive can match or beat unary gRPC without multiplexing.
 * - Long Polling holds open connections longer, consuming more connection slots.
 */
export function simulateApiProtocol(
  cfg: ApiProtocolConfig,
  incomingRps: number,
  extraLatencyMs: number
): ProtocolStepOutput {
  const payloadKb = cfg.requestPayloadKb + cfg.responsePayloadKb;
  const compressionFactor = cfg.compressionEnabled ? 0.65 : 1;
  const effectivePayloadKb = payloadKb * compressionFactor;

  let serializationMs = 0.08 * effectivePayloadKb;
  if (cfg.serialization === 'protobuf') {
    serializationMs = 0.025 * effectivePayloadKb;
  } else if (cfg.serialization === 'msgpack') {
    serializationMs = 0.04 * effectivePayloadKb;
  } else if (cfg.serialization === 'text') {
    serializationMs = 0.03 * effectivePayloadKb;
  }

  let protocolOverheadMs = 2;
  let concurrencyMultiplier = cfg.connectionReuse ? 1.2 : 0.75;
  let cpuPerRpsWeight = 1.0;

  switch (cfg.protocol) {
    case 'rest': {
      const keepAlivePenalty = cfg.httpKeepAlive === false ? 12 : 0;
      protocolOverheadMs = 2.5 + keepAlivePenalty;
      concurrencyMultiplier = cfg.httpKeepAlive !== false ? 1.25 : 0.65;
      cpuPerRpsWeight = 1.0;
      break;
    }
    case 'grpc': {
      const mux = cfg.http2Multiplexing !== false ? 1.65 : 1.0;
      const streamingBonus =
        cfg.grpcMode && cfg.grpcMode !== 'unary' ? 0.65 : 1.0;
      protocolOverheadMs = (cfg.http2Multiplexing !== false ? 1.8 : 3.2) * streamingBonus;
      concurrencyMultiplier = mux;
      cpuPerRpsWeight = 0.78;
      break;
    }
    case 'graphql': {
      // AST parsing, validation, and resolver tree overhead
      protocolOverheadMs = 6.5;
      serializationMs *= 1.25;
      concurrencyMultiplier = 1.0;
      cpuPerRpsWeight = 1.35;
      break;
    }
    case 'websocket': {
      protocolOverheadMs = 1.2;
      concurrencyMultiplier = 1.5;
      cpuPerRpsWeight = 0.7;
      break;
    }
    case 'sse': {
      protocolOverheadMs = 1.8;
      concurrencyMultiplier = 1.35;
      cpuPerRpsWeight = 0.8;
      break;
    }
    case 'long_polling': {
      protocolOverheadMs = 18;
      concurrencyMultiplier = 0.55;
      cpuPerRpsWeight = 1.25;
      break;
    }
  }

  const maxRps = Math.max(50, cfg.maxConcurrentConnections * 2 * concurrencyMultiplier);
  const loadRatio = incomingRps / maxRps;
  const processedRps = Math.min(incomingRps, maxRps);
  const droppedRps = Math.max(0, incomingRps - maxRps);

  const queueingFactor = loadRatio < 0.5 ? 1 + loadRatio * 0.3 : 1 + Math.min(8, (loadRatio * loadRatio) / Math.max(0.05, 1 - Math.min(0.95, loadRatio)));
  const rawLatency =
    (cfg.networkLatencyMs + protocolOverheadMs + serializationMs) * queueingFactor + extraLatencyMs;
  const avgLatencyMs = Math.min(cfg.timeoutMs, rawLatency);

  const cpuUtilization = Math.min(100, loadRatio * 75 * cpuPerRpsWeight);
  const memoryUtilization = Math.min(100, 20 + loadRatio * 55);
  const activeConnections = Math.min(
    cfg.maxConcurrentConnections,
    incomingRps * (avgLatencyMs / 1000 + (cfg.protocol === 'websocket' || cfg.protocol === 'long_polling' ? 0.5 : 0.05))
  );
  const connectionPoolUtilization = Math.min(
    100,
    (activeConnections / Math.max(1, cfg.maxConcurrentConnections)) * 100
  );

  const healthStatus: NodeHealthStatus =
    loadRatio > 1 || rawLatency > cfg.timeoutMs
      ? 'overloaded'
      : loadRatio > 0.8
        ? 'degraded'
        : 'healthy';

  return {
    processedRps,
    droppedRps,
    avgLatencyMs,
    cpuUtilization,
    memoryUtilization,
    activeConnections,
    connectionPoolUtilization,
    healthStatus,
  };
}
