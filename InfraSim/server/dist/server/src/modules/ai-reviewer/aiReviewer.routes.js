import { Router } from 'express';
import { env } from '../../config/env.js';
export const aiReviewerRouter = Router();
aiReviewerRouter.post('/review', async (req, res) => {
    const { architectureName, nodes, edges, simulationResult, costEstimate, failures } = req.body;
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
                const json = (await response.json());
                const content = json.choices?.[0]?.message?.content;
                if (content) {
                    const parsed = JSON.parse(content);
                    const result = {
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
        }
        catch {
            // Fall through to deterministic grounded analyzer
        }
    }
    // Grounded deterministic analyzer fallback
    const recommendations = [];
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
    const fallback = {
        architectureName,
        overallScore: Math.max(15, score),
        summary: `Grounded analysis of ${nodes.length} components at ${simulationResult.trafficProfile.requestsPerSecond} RPS ($${costEstimate.totalMonthlyUsd.toFixed(2)}/mo).`,
        recommendations,
        source: 'deterministic_analyzer',
        generatedAt: new Date().toISOString(),
    };
    res.json(fallback);
});
