import type { ComponentType } from './architecture';

export type PricingProviderId = 'generic' | 'aws_style' | 'gcp_style';

export interface PricingRates {
  loadBalancerPerInstanceMonthly: number;
  appServerPerCoreMonthly: number;
  appServerPerGbRamMonthly: number;
  redisPerGbMonthly: number;
  postgresPerCoreMonthly: number;
  postgresPerGbRamMonthly: number;
  postgresPerGbStorageMonthly: number;
  postgresReadReplicaMultiplier: number;
  messageQueueBaseMonthly: number;
  workerPerCoreMonthly: number;
  workerPerGbRamMonthly: number;
  cdnBaseMonthly: number;
  cdnPerGbpsMonthly: number;
  dataTransferPerGbUsd: number;
}

export interface PricingProfile {
  id: PricingProviderId;
  name: string;
  version: string;
  updatedAt: string;
  isIllustrative: true;
  description: string;
  rates: PricingRates;
}

export interface NodeCostBreakdown {
  nodeId: string;
  nodeName: string;
  nodeType: ComponentType;
  monthlyCostUsd: number;
  annualCostUsd: number;
  details: string;
}

export interface ArchitectureCostEstimate {
  profileId: PricingProviderId;
  profileName: string;
  profileVersion: string;
  isIllustrative: true;
  nodeCosts: NodeCostBreakdown[];
  computeMonthlyUsd: number;
  databaseMonthlyUsd: number;
  cachingMonthlyUsd: number;
  networkingMonthlyUsd: number;
  messagingMonthlyUsd: number;
  storageMonthlyUsd: number;
  estimatedDataTransferMonthlyUsd: number;
  totalMonthlyUsd: number;
  totalAnnualUsd: number;
  costPerMillionRequestsUsd: number | null;
  costPerSuccessfulRequestUsd: number | null;
}
