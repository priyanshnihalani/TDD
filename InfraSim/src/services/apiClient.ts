import type {
  AIReviewRecommendation,
  AIReviewResponse,
  ArchitectureCostEstimate,
  ArchitectureGraph,
  InfraEdge,
  InfraNode,
  InjectedFailure,
  SimulationResult,
} from '@shared/types';

const API_BASE = '/api';

export async function fetchSavedArchitectures(): Promise<ArchitectureGraph[]> {
  try {
    const res = await fetch(`${API_BASE}/architectures`);
    if (res.ok) {
      return (await res.json()) as ArchitectureGraph[];
    }
  } catch {
    // Fallback to localStorage when backend is offline
  }
  try {
    return JSON.parse(localStorage.getItem('infrasim_saved_archs') || '[]') as ArchitectureGraph[];
  } catch {
    return [];
  }
}

export async function saveArchitectureRemote(graph: ArchitectureGraph): Promise<ArchitectureGraph> {
  // Always persist locally as well
  try {
    const existing = JSON.parse(
      localStorage.getItem('infrasim_saved_archs') || '[]'
    ) as ArchitectureGraph[];
    const filtered = existing.filter((a) => a.id !== graph.id);
    localStorage.setItem('infrasim_saved_archs', JSON.stringify([graph, ...filtered]));
  } catch {
    // ignore storage errors
  }

  try {
    const res = await fetch(`${API_BASE}/architectures`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(graph),
    });
    if (res.ok) {
      return (await res.json()) as ArchitectureGraph;
    }
  } catch {
    // Offline fallback already saved above
  }
  return graph;
}

export async function deleteSavedArchitecture(id: string): Promise<void> {
  try {
    const existing = JSON.parse(
      localStorage.getItem('infrasim_saved_archs') || '[]'
    ) as ArchitectureGraph[];
    localStorage.setItem(
      'infrasim_saved_archs',
      JSON.stringify(existing.filter((a) => a.id !== id))
    );
  } catch {
    // ignore
  }
  try {
    await fetch(`${API_BASE}/architectures/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // ignore
  }
}

export async function requestAiArchitectureReview(payload: {
  architectureName: string;
  nodes: InfraNode[];
  edges: InfraEdge[];
  simulationResult: SimulationResult;
  costEstimate: ArchitectureCostEstimate;
  failures: InjectedFailure[];
}): Promise<AIReviewResponse> {
  try {
    const res = await fetch(`${API_BASE}/ai-reviewer/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return (await res.json()) as AIReviewResponse;
    }
  } catch {
    // Fall back to deterministic grounded analyzer
  }

  return buildGroundedDeterministicReview(payload);
}

export function buildGroundedDeterministicReview(payload: {
  architectureName: string;
  nodes: InfraNode[];
  edges: InfraEdge[];
  simulationResult: SimulationResult;
  costEstimate: ArchitectureCostEstimate;
}): AIReviewResponse {
  const { architectureName, nodes, simulationResult, costEstimate } = payload;
  const recommendations: AIReviewRecommendation[] = [];
  let score = 92;

  const hasRedis = nodes.some((n) => n.data.type === 'redis_cache');
  const hasDb = nodes.some((n) => n.data.type === 'postgres_db');
  const hasCdn = nodes.some((n) => n.data.type === 'cdn');

  if (simulationResult.summary.singlePointsOfFailure.length > 0) {
    score -= 15;
    recommendations.push({
      problem: `Single Points of Failure detected: ${simulationResult.summary.singlePointsOfFailure.join(', ')}`,
      severity: 'critical',
      whyItMatters:
        'A single instance crash or maintenance window will cause immediate downtime or severe capacity loss.',
      suggestedSolution:
        'Increase Load Balancer instances to >= 2, App Server replicas to >= 2, and add at least 1 PostgreSQL read replica.',
      expectedImpact: 'Eliminates single-node outage downtime and improves availability.',
      estimatedCostImpact: '+$22 to +$250/mo depending on instance sizes.',
    });
  }

  if (hasDb && !hasRedis) {
    score -= 12;
    recommendations.push({
      problem: 'No Redis Cache in front of PostgreSQL Database',
      severity: 'high',
      whyItMatters: `All ${Math.round(simulationResult.summary.avgThroughputRps)} rps hit PostgreSQL directly, increasing query latency (current P95: ${simulationResult.summary.p95LatencyMs.toFixed(1)}ms).`,
      suggestedSolution:
        'Add a Redis Cache node between Application Servers and PostgreSQL with a 75–90% cache hit ratio for read queries.',
      expectedImpact: 'Reduces DB QPS by 70–85% and lowers read latency.',
      estimatedCostImpact: '+$56/mo for a 4 GB Redis instance.',
    });
  }

  if (!hasCdn && simulationResult.summary.avgThroughputRps > 800) {
    score -= 6;
    recommendations.push({
      problem: 'Missing CDN at the network edge',
      severity: 'medium',
      whyItMatters:
        'Static assets and cacheable responses are hitting origin servers unnecessarily.',
      suggestedSolution: 'Place a CDN node in front of the Load Balancer.',
      expectedImpact: 'Offloads 60–85% of static traffic from origin compute.',
      estimatedCostImpact: '+$135/mo (often offset by lower compute replicas).',
    });
  }

  if (simulationResult.summary.overallErrorRatePercent > 1) {
    score -= 20;
    recommendations.push({
      problem: `High Error Rate (${simulationResult.summary.overallErrorRatePercent.toFixed(2)}%) — Bottleneck: ${simulationResult.summary.bottleneckNodeName ?? 'Unknown'}`,
      severity: 'critical',
      whyItMatters: `${simulationResult.summary.failedRequests.toLocaleString()} requests failed during the ${simulationResult.ticks.length}s simulation.`,
      suggestedSolution:
        'Enable horizontal auto-scaling on Application Servers or scale up the bottleneck node capacity.',
      expectedImpact: 'Brings error rate below 1% under peak traffic.',
      estimatedCostImpact: 'Scales dynamically with replica count.',
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      problem: 'No critical bottlenecks observed under current traffic',
      severity: 'low',
      whyItMatters: `Architecture handled ${simulationResult.summary.totalRequests.toLocaleString()} requests with ${simulationResult.summary.overallErrorRatePercent.toFixed(2)}% errors and P95 latency of ${simulationResult.summary.p95LatencyMs.toFixed(1)}ms.`,
      suggestedSolution:
        'Test resilience by injecting a node crash or 3× traffic spike in the Failure Injection panel.',
      expectedImpact: 'Validates failover and auto-scaling behavior.',
      estimatedCostImpact: `Current estimate: $${costEstimate.totalMonthlyUsd.toFixed(2)}/mo.`,
    });
  }

  return {
    architectureName,
    overallScore: Math.max(15, score),
    summary: `Grounded analysis of ${nodes.length} components at ${simulationResult.trafficProfile.requestsPerSecond} base RPS. Estimated cost: $${costEstimate.totalMonthlyUsd.toFixed(2)}/mo.`,
    recommendations,
    source: 'deterministic_analyzer',
    generatedAt: new Date().toISOString(),
  };
}
