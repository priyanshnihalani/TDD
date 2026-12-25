import { Router } from 'express';
import type {
  AIReviewRecommendation,
  AIReviewResponse,
  ArchitectureCostEstimate,
  InfraEdge,
  InfraNode,
  InjectedFailure,
  SimulationResult,
} from '../../../../shared/types';
import { env } from '../../config/env.js';

export const aiReviewerRouter = Router();

aiReviewerRouter.post('/review', async (req, res) => {
  const { architectureName, nodes, edges, simulationResult, costEstimate, failures } =
    req.body as {
      architectureName: string;
      nodes: InfraNode[];
      edges: InfraEdge[];
      simulationResult: SimulationResult;
      costEstimate: ArchitectureCostEstimate;
      failures: InjectedFailure[];
    };

  if (!Array.isArray(nodes) || !simulationResult || !costEstimate) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }

  // Use configured LLM provider if AI_API_KEY is set server-side
  if (env.aiApiKey) {
    try {
      const prompt = `You are a Principal Cloud Architect reviewing "${architectureName}".
Analyze ONLY the grounded simulation and architecture data provided below. Do not invent metrics.
Nodes: ${JSON.stringify(nodes.map((n) => ({ name: n.data.name, type: n.data.type, config: n.data.config })))}
Edges: ${JSON.stringify(edges.map((e) => `${e.source} -> ${e.target}`))}
Simulation Summary: ${JSON.stringify(simulationResult.summary)}
Cost Estimate: ${JSON.stringify({ totalMonthlyUsd: costEstimate.totalMonthlyUsd, nodeCosts: costEstimate.nodeCosts })}
Active Failures: ${JSON.stringify(failures?.filter((f) => f.enabled) ?? [])}

Return valid JSON matching: { "overallScore": number, "summary": string, "recommendations": [{ "problem": string, "severity": "critical"|"high"|"medium"|"low", "whyItMatters": string, "suggestedSolution": string, "expectedImpact": string, "estimatedCostImpact": string }] }`;

      const response = await fetch(`${env.aiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.aiApiKey}`,
        },
        body: JSON.stringify({
          model: env.aiModel,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          temperature: 0.2,
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as {
            overallScore: number;
            summary: string;
            recommendations: AIReviewRecommendation[];
          };
          const result: AIReviewResponse = {
            architectureName,
            overallScore: parsed.overallScore,
            summary: parsed.summary,
            recommendations: parsed.recommendations,
            source: 'ai',
            generatedAt: new Date().toISOString(),
          };
          res.json(result);
          return;
        }
      }
    } catch {
      // Fall through to deterministic grounded analyzer
    }
  }

  // Grounded deterministic analyzer fallback
  const recommendations: AIReviewRecommendation[] = [];
  let score = 92;

  const hasRedis = nodes.some((n) => n.data.type === 'redis_cache');
  const hasDb = nodes.some((n) => n.data.type === 'postgres_db');

  if (simulationResult.summary.singlePointsOfFailure.length > 0) {
    score -= 15;
    recommendations.push({
      problem: `Single Points of Failure: ${simulationResult.summary.singlePointsOfFailure.join(', ')}`,
      severity: 'critical',
      whyItMatters: 'A single instance outage causes immediate service disruption.',
      suggestedSolution: 'Add redundant LB instances, >=2 app replicas, and >=1 DB read replica.',
      expectedImpact: 'Eliminates single-node outage downtime.',
      estimatedCostImpact: '+$22 to +$250/mo.',
    });
  }

  if (hasDb && !hasRedis) {
    score -= 12;
    recommendations.push({
      problem: 'Missing Redis Cache layer before PostgreSQL',
      severity: 'high',
      whyItMatters: `Direct DB queries resulted in P95 latency of ${simulationResult.summary.p95LatencyMs.toFixed(1)}ms.`,
      suggestedSolution: 'Insert Redis Cache between App Servers and PostgreSQL.',
      expectedImpact: 'Offloads 70–85% of read queries.',
      estimatedCostImpact: '+$56/mo.',
    });
  }

  if (simulationResult.summary.overallErrorRatePercent > 1) {
    score -= 20;
    recommendations.push({
      problem: `Elevated Error Rate (${simulationResult.summary.overallErrorRatePercent.toFixed(2)}%) at ${simulationResult.summary.bottleneckNodeName ?? 'bottleneck'}`,
      severity: 'critical',
      whyItMatters: `${simulationResult.summary.failedRequests} requests failed.`,
      suggestedSolution: 'Enable horizontal auto-scaling or increase bottleneck capacity.',
      expectedImpact: 'Reduces error rate below 1%.',
      estimatedCostImpact: 'Scales with replica count.',
    });
  }

  const fallback: AIReviewResponse = {
    architectureName,
    overallScore: Math.max(15, score),
    summary: `Grounded analysis of ${nodes.length} components at ${simulationResult.trafficProfile.requestsPerSecond} RPS ($${costEstimate.totalMonthlyUsd.toFixed(2)}/mo).`,
    recommendations,
    source: 'deterministic_analyzer',
    generatedAt: new Date().toISOString(),
  };

  res.json(fallback);
});

aiReviewerRouter.post('/decision-advisor', (req, res) => {
  const { question, architectureName, nodes, trafficProfile } = req.body as {
    question: string;
    architectureName: string;
    nodes: InfraNode[];
    trafficProfile: { requestsPerSecond: number; pattern: string; readWriteRatio: number; avgPayloadKb: number };
  };

  if (!question || !Array.isArray(nodes) || !trafficProfile) {
    res.status(400).json({ error: 'question, nodes, and trafficProfile are required.' });
    return;
  }

  const rps = trafficProfile.requestsPerSecond;
  const q = question.toLowerCase();
  const isMessaging = q.includes('kafka') || q.includes('bullmq') || q.includes('rabbitmq');

  res.json({
    question,
    architectureName,
    source: 'deterministic_advisor',
    generatedAt: new Date().toISOString(),
    recommendations: [
      {
        currentProblem: `Evaluating "${question}" at ${rps} base RPS (${trafficProfile.pattern})`,
        alternatives: isMessaging
          ? [
              {
                name: 'Apache Kafka',
                advantages: ['Partitioned throughput', 'Log replay'],
                disadvantages: ['Higher ops complexity'],
              },
              {
                name: 'BullMQ (Redis)',
                advantages: ['Simple Redis-backed jobs', 'Delayed/priority jobs'],
                disadvantages: ['Single Redis dependency'],
              },
            ]
          : [
              {
                name: 'gRPC (HTTP/2 + Protobuf)',
                advantages: ['Compact binary payloads', 'Multiplexing'],
                disadvantages: ['Needs gRPC-Web for browsers'],
              },
              {
                name: 'REST (HTTP Keep-Alive + JSON)',
                advantages: ['Universal client support', 'Simple caching'],
                disadvantages: ['Larger JSON payload overhead'],
              },
            ],
        expectedPerformanceImpact: `Grounded for ${rps} RPS with ${nodes.length} components.`,
        operationalComplexity: rps >= 2500 ? 'High' : 'Medium',
        costImplications: 'See Cost Explorer for profile-specific monthly delta.',
        recommendedApproach: isMessaging
          ? rps >= 2500
            ? 'Use Apache Kafka for high-volume partitioned streaming.'
            : 'Use BullMQ for straightforward background job processing.'
          : 'Use REST at the edge and gRPC for internal service-to-service hops.',
        changeConditions: 'Re-evaluate if sustained RPS doubles or payload size exceeds 32 KB.',
        missingAssumptions: ['Team operational familiarity and strict ordering SLA.'],
      },
    ],
  });
});
