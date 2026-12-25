import type { InfraEdge, InfraNode } from './architecture';
import type { InjectedFailure, TrafficProfile } from './simulation';

export interface ChallengeCriteria {
  maxP95LatencyMs: number;
  maxErrorRatePercent: number;
  maxMonthlyCostUsd: number;
  minThroughputRps: number;
  injectedFailures?: InjectedFailure[];
}

export interface ChallengeCheckResult {
  label: string;
  passed: boolean;
  actual: string;
  target: string;
}

export interface ChallengeEvaluation {
  scenarioId: string;
  scenarioTitle: string;
  passed: boolean;
  score: number;
  checks: ChallengeCheckResult[];
  evaluatedAt: string;
}

export interface ScenarioDefinition {
  id: string;
  title: string;
  slug: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  explanation: string;
  nodes: InfraNode[];
  edges: InfraEdge[];
  defaultTraffic: TrafficProfile;
  suggestedExperiments: string[];
  knownBottlenecks: string[];
  challenge?: ChallengeCriteria;
}

export interface AIReviewRecommendation {
  problem: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  whyItMatters: string;
  suggestedSolution: string;
  expectedImpact: string;
  estimatedCostImpact: string;
}

export interface AIReviewResponse {
  architectureName: string;
  overallScore: number;
  summary: string;
  recommendations: AIReviewRecommendation[];
  source: 'ai' | 'deterministic_analyzer';
  generatedAt: string;
}
