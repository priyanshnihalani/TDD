import { DEFAULT_PRICING_PROFILES } from './profiles';
export function calculateNodeMonthlyCost(type, config, profile = DEFAULT_PRICING_PROFILES.generic) {
    const r = profile.rates;
    switch (type) {
        case 'load_balancer': {
            const c = config;
            const cost = c.instances * r.loadBalancerPerInstanceMonthly;
            return {
                monthlyCost: round2(cost),
                details: `${c.instances} instance(s) × $${r.loadBalancerPerInstanceMonthly}/mo`,
            };
        }
        case 'app_server': {
            const c = config;
            const perReplica = c.cpuCores * r.appServerPerCoreMonthly + c.ramGb * r.appServerPerGbRamMonthly;
            const cost = perReplica * c.replicas;
            return {
                monthlyCost: round2(cost),
                details: `${c.replicas} replica(s) × (${c.cpuCores} vCPU, ${c.ramGb} GB RAM)`,
            };
        }
        case 'redis_cache': {
            const c = config;
            const cost = c.memorySizeGb * r.redisPerGbMonthly;
            return {
                monthlyCost: round2(cost),
                details: `${c.memorySizeGb} GB memory × $${r.redisPerGbMonthly}/GB`,
            };
        }
        case 'postgres_db': {
            const c = config;
            const primaryCompute = c.cpuCores * r.postgresPerCoreMonthly + c.ramGb * r.postgresPerGbRamMonthly;
            const replicaCompute = primaryCompute * c.readReplicas * r.postgresReadReplicaMultiplier;
            const storage = c.storageCapacityGb * (1 + c.readReplicas) * r.postgresPerGbStorageMonthly;
            const cost = primaryCompute + replicaCompute + storage;
            return {
                monthlyCost: round2(cost),
                details: `Primary (${c.cpuCores} vCPU, ${c.ramGb} GB) + ${c.readReplicas} replica(s) + ${c.storageCapacityGb} GB storage`,
            };
        }
        case 'message_queue': {
            const c = config;
            const tierMultiplier = c.queueType === 'kafka_topic' ? 2.5 : c.queueType === 'fifo' ? 1.3 : 1;
            const cost = r.messageQueueBaseMonthly * tierMultiplier + c.workers * 4;
            return {
                monthlyCost: round2(cost),
                details: `${c.queueType} queue + ${c.workers} consumer worker(s)`,
            };
        }
        case 'worker_server': {
            const c = config;
            const cost = (c.cpuCores * r.workerPerCoreMonthly + c.ramGb * r.workerPerGbRamMonthly) *
                Math.max(1, Math.ceil(c.workers / 2));
            return {
                monthlyCost: round2(cost),
                details: `${c.workers} workers (${c.cpuCores} vCPU, ${c.ramGb} GB RAM)`,
            };
        }
        case 'cdn': {
            const c = config;
            const geoMultiplier = c.geoDistribution === 'global_edge' ? 1.5 : c.geoDistribution === 'multi_region' ? 1.2 : 1;
            const cost = (r.cdnBaseMonthly + c.bandwidthGbps * r.cdnPerGbpsMonthly) * geoMultiplier;
            return {
                monthlyCost: round2(cost),
                details: `${c.bandwidthGbps} Gbps (${c.geoDistribution.replace('_', ' ')})`,
            };
        }
    }
}
export function calculateArchitectureCost(nodes, profile = DEFAULT_PRICING_PROFILES.generic, avgRps = 0, avgPayloadKb = 12, successfulRps) {
    const nodeCosts = [];
    let computeMonthlyUsd = 0;
    let databaseMonthlyUsd = 0;
    let cachingMonthlyUsd = 0;
    let networkingMonthlyUsd = 0;
    let messagingMonthlyUsd = 0;
    let storageMonthlyUsd = 0;
    for (const node of nodes) {
        const { monthlyCost, details } = calculateNodeMonthlyCost(node.data.type, node.data.config, profile);
        nodeCosts.push({
            nodeId: node.id,
            nodeName: node.data.name,
            nodeType: node.data.type,
            monthlyCostUsd: monthlyCost,
            annualCostUsd: round2(monthlyCost * 12),
            details,
        });
        switch (node.data.type) {
            case 'app_server':
            case 'worker_server':
                computeMonthlyUsd += monthlyCost;
                break;
            case 'postgres_db': {
                const db = node.data.config;
                const stor = db.storageCapacityGb * (1 + db.readReplicas) * profile.rates.postgresPerGbStorageMonthly;
                storageMonthlyUsd += stor;
                databaseMonthlyUsd += Math.max(0, monthlyCost - stor);
                break;
            }
            case 'redis_cache':
                cachingMonthlyUsd += monthlyCost;
                break;
            case 'load_balancer':
            case 'cdn':
                networkingMonthlyUsd += monthlyCost;
                break;
            case 'message_queue':
                messagingMonthlyUsd += monthlyCost;
                break;
        }
    }
    // Monthly data transfer estimate based on avgRps * avgPayloadKb * seconds_in_month
    const secondsPerMonth = 30 * 24 * 3600;
    const totalGbPerMonth = (avgRps * avgPayloadKb * secondsPerMonth) / (1024 * 1024);
    const estimatedDataTransferMonthlyUsd = round2(totalGbPerMonth * profile.rates.dataTransferPerGbUsd);
    const totalMonthlyUsd = round2(computeMonthlyUsd +
        databaseMonthlyUsd +
        cachingMonthlyUsd +
        networkingMonthlyUsd +
        messagingMonthlyUsd +
        storageMonthlyUsd +
        estimatedDataTransferMonthlyUsd);
    const monthlyRequests = avgRps * secondsPerMonth;
    const monthlySuccessfulRequests = (successfulRps ?? avgRps) * secondsPerMonth;
    return {
        profileId: profile.id,
        profileName: profile.name,
        profileVersion: profile.version,
        isIllustrative: true,
        nodeCosts,
        computeMonthlyUsd: round2(computeMonthlyUsd),
        databaseMonthlyUsd: round2(databaseMonthlyUsd),
        cachingMonthlyUsd: round2(cachingMonthlyUsd),
        networkingMonthlyUsd: round2(networkingMonthlyUsd),
        messagingMonthlyUsd: round2(messagingMonthlyUsd),
        storageMonthlyUsd: round2(storageMonthlyUsd),
        estimatedDataTransferMonthlyUsd,
        totalMonthlyUsd,
        totalAnnualUsd: round2(totalMonthlyUsd * 12),
        costPerMillionRequestsUsd: monthlyRequests > 0 ? round4((totalMonthlyUsd / monthlyRequests) * 1_000_000) : null,
        costPerSuccessfulRequestUsd: monthlySuccessfulRequests > 0 ? round6(totalMonthlyUsd / monthlySuccessfulRequests) : null,
    };
}
function round2(n) {
    return Math.round(n * 100) / 100;
}
function round4(n) {
    return Math.round(n * 10000) / 10000;
}
function round6(n) {
    return Math.round(n * 1000000) / 1000000;
}
