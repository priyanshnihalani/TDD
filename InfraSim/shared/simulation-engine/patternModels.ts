import type { NodeHealthStatus, PatternNodeConfig } from '../types';

export interface PatternStepOutput {
  forwardedRps: number;
  shedRps: number;
  latencyDeltaMs: number;
  healthStatus: NodeHealthStatus;
}

export function simulatePatternNode(
  cfg: PatternNodeConfig,
  incomingRps: number,
  downstreamOverloaded: boolean,
  extraLatencyMs: number
): PatternStepOutput {
  switch (cfg.patternKind) {
    case 'rate_limiter':
    case 'load_shedding': {
      const limit = (cfg.rateLimitRps ?? 1500) + (cfg.burstCapacity ?? 300) * 0.25;
      const forwardedRps = Math.min(incomingRps, limit);
      const shedRps = Math.max(0, incomingRps - limit);
      return {
        forwardedRps,
        shedRps,
        latencyDeltaMs: 1 + extraLatencyMs,
        healthStatus: shedRps > 0 ? 'degraded' : 'healthy',
      };
    }

    case 'circuit_breaker': {
      if (downstreamOverloaded) {
        // Circuit trips open: sheds 70% of traffic fast to let downstream recover
        const forwardedRps = incomingRps * 0.3;
        const shedRps = incomingRps * 0.7;
        return {
          forwardedRps,
          shedRps,
          latencyDeltaMs: 1 + extraLatencyMs,
          healthStatus: 'degraded',
        };
      }
      return {
        forwardedRps: incomingRps,
        shedRps: 0,
        latencyDeltaMs: 0.5 + extraLatencyMs,
        healthStatus: 'healthy',
      };
    }

    case 'retry_backoff': {
      const attempts = Math.max(1, cfg.maxAttempts ?? 3);
      const delayMs = cfg.initialDelayMs ?? 50;
      const overhead = downstreamOverloaded ? delayMs * 0.5 * (attempts - 1) : 0.5;
      return {
        forwardedRps: downstreamOverloaded ? incomingRps * 1.15 : incomingRps,
        shedRps: 0,
        latencyDeltaMs: overhead + extraLatencyMs,
        healthStatus: downstreamOverloaded ? 'degraded' : 'healthy',
      };
    }

    case 'bulkhead': {
      const cap = (cfg.maxConcurrentIsolations ?? 200) * 15;
      const forwardedRps = Math.min(incomingRps, cap);
      const shedRps = Math.max(0, incomingRps - cap);
      return {
        forwardedRps,
        shedRps,
        latencyDeltaMs: 1 + extraLatencyMs,
        healthStatus: shedRps > 0 ? 'degraded' : 'healthy',
      };
    }

    default: {
      // Data / Integration patterns (CQRS, Sharding, Saga, Transactional Outbox, API Gateway)
      return {
        forwardedRps: incomingRps,
        shedRps: 0,
        latencyDeltaMs:
          (cfg.patternKind === 'saga' || cfg.patternKind === 'transactional_outbox' ? 4 : 1) +
          extraLatencyMs,
        healthStatus: 'healthy',
      };
    }
  }
}
