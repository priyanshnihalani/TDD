import type {
  ArchitectureCostEstimate,
  ChallengeCheckResult,
  ChallengeEvaluation,
  ScenarioDefinition,
  SimulationResult,
} from '../types';

export function evaluateChallenge(
  scenario: ScenarioDefinition,
  simulationResult: SimulationResult,
  costEstimate: ArchitectureCostEstimate
): ChallengeEvaluation {
  const criteria = scenario.challenge;
  if (!criteria) {
    return {
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      passed: simulationResult.summary.survived,
      score: simulationResult.summary.survived ? 100 : 40,
      checks: [],
      evaluatedAt: new Date().toISOString(),
    };
  }

  const checks: ChallengeCheckResult[] = [
    {
      label: 'P95 Latency SLA',
      passed: simulationResult.summary.p95LatencyMs <= criteria.maxP95LatencyMs,
      actual: `${simulationResult.summary.p95LatencyMs.toFixed(1)} ms`,
      target: `<= ${criteria.maxP95LatencyMs} ms`,
    },
    {
      label: 'Error Rate SLA',
      passed: simulationResult.summary.overallErrorRatePercent <= criteria.maxErrorRatePercent,
      actual: `${simulationResult.summary.overallErrorRatePercent.toFixed(2)}%`,
      target: `<= ${criteria.maxErrorRatePercent}%`,
    },
    {
      label: 'Throughput Target',
      passed: simulationResult.summary.avgThroughputRps >= criteria.minThroughputRps,
      actual: `${simulationResult.summary.avgThroughputRps.toFixed(0)} rps`,
      target: `>= ${criteria.minThroughputRps} rps`,
    },
    {
      label: 'Monthly Cost Budget',
      passed: costEstimate.totalMonthlyUsd <= criteria.maxMonthlyCostUsd,
      actual: `$${costEstimate.totalMonthlyUsd.toFixed(2)}/mo`,
      target: `<= $${criteria.maxMonthlyCostUsd}/mo`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const passed = passedCount === checks.length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    passed,
    score,
    checks,
    evaluatedAt: new Date().toISOString(),
  };
}
