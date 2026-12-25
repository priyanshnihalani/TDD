import { COMPONENT_CATALOG } from './componentCatalog';
export function isValidConnection(sourceType, targetType) {
    const def = COMPONENT_CATALOG[sourceType];
    if (!def.allowedTargets.includes(targetType)) {
        return {
            valid: false,
            reason: `${def.label} cannot connect directly to ${COMPONENT_CATALOG[targetType].label}. Allowed targets: ${def.allowedTargets.length > 0
                ? def.allowedTargets.map((t) => COMPONENT_CATALOG[t].label).join(', ')
                : 'None (terminal node)'}.`,
        };
    }
    return { valid: true };
}
export function wouldCreateCycle(nodes, edges, newSource, newTarget) {
    if (newSource === newTarget)
        return true;
    const adj = new Map();
    for (const node of nodes) {
        adj.set(node.id, []);
    }
    for (const edge of edges) {
        adj.get(edge.source)?.push(edge.target);
    }
    adj.get(newSource)?.push(newTarget);
    // BFS from newTarget to see if newSource is reachable
    const visited = new Set();
    const queue = [newTarget];
    while (queue.length > 0) {
        const curr = queue.shift();
        if (curr === newSource)
            return true;
        if (visited.has(curr))
            continue;
        visited.add(curr);
        for (const next of adj.get(curr) ?? []) {
            if (!visited.has(next)) {
                queue.push(next);
            }
        }
    }
    return false;
}
export function validateNodeConfig(node) {
    const issues = [];
    const prefix = `${node.id}-cfg`;
    switch (node.data.type) {
        case 'load_balancer': {
            const c = node.data.config;
            if (c.maxConnections < 100) {
                issues.push({
                    id: `${prefix}-maxConn`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'maxConnections',
                    message: `${node.data.name}: Max connections must be at least 100.`,
                });
            }
            if (c.instances < 1) {
                issues.push({
                    id: `${prefix}-instances`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'instances',
                    message: `${node.data.name}: Load balancer needs at least 1 instance.`,
                });
            }
            if (c.instances === 1) {
                issues.push({
                    id: `${prefix}-spof`,
                    severity: 'warning',
                    nodeId: node.id,
                    field: 'instances',
                    message: `${node.data.name}: Single LB instance is a single point of failure.`,
                });
            }
            break;
        }
        case 'app_server': {
            const c = node.data.config;
            if (c.replicas < 1) {
                issues.push({
                    id: `${prefix}-replicas`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'replicas',
                    message: `${node.data.name}: Must have at least 1 replica.`,
                });
            }
            if (c.maxRps <= 0 || c.processingTimeMs <= 0) {
                issues.push({
                    id: `${prefix}-rps`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'maxRps',
                    message: `${node.data.name}: Max RPS and processing time must be positive.`,
                });
            }
            if (c.autoScalingEnabled && c.minReplicas > c.maxReplicas) {
                issues.push({
                    id: `${prefix}-autoscale`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'minReplicas',
                    message: `${node.data.name}: Min replicas cannot exceed max replicas.`,
                });
            }
            if (c.autoScalingEnabled && c.scaleDownThreshold >= c.cpuScalingThreshold) {
                issues.push({
                    id: `${prefix}-threshold`,
                    severity: 'warning',
                    nodeId: node.id,
                    field: 'scaleDownThreshold',
                    message: `${node.data.name}: Scale-down threshold should be lower than scale-up threshold.`,
                });
            }
            break;
        }
        case 'redis_cache': {
            const c = node.data.config;
            if (c.cacheHitRatio < 0 || c.cacheHitRatio > 0.99) {
                issues.push({
                    id: `${prefix}-hitRatio`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'cacheHitRatio',
                    message: `${node.data.name}: Cache hit ratio must be between 0 and 0.99.`,
                });
            }
            if (c.memorySizeGb <= 0) {
                issues.push({
                    id: `${prefix}-mem`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'memorySizeGb',
                    message: `${node.data.name}: Memory size must be greater than 0 GB.`,
                });
            }
            break;
        }
        case 'postgres_db': {
            const c = node.data.config;
            if (c.maxConnections < 10) {
                issues.push({
                    id: `${prefix}-dbConn`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'maxConnections',
                    message: `${node.data.name}: Max connections should be at least 10.`,
                });
            }
            if (c.maxQps < 10) {
                issues.push({
                    id: `${prefix}-dbQps`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'maxQps',
                    message: `${node.data.name}: Max QPS must be at least 10.`,
                });
            }
            if (c.readReplicas === 0) {
                issues.push({
                    id: `${prefix}-dbReplica`,
                    severity: 'warning',
                    nodeId: node.id,
                    field: 'readReplicas',
                    message: `${node.data.name}: 0 read replicas limits read scalability and availability.`,
                });
            }
            break;
        }
        case 'message_queue': {
            const c = node.data.config;
            if (c.maxQueueSize < 100) {
                issues.push({
                    id: `${prefix}-qSize`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'maxQueueSize',
                    message: `${node.data.name}: Max queue size must be at least 100.`,
                });
            }
            break;
        }
        case 'worker_server': {
            const c = node.data.config;
            if (c.workers < 1 || c.maxConcurrentJobs < 1) {
                issues.push({
                    id: `${prefix}-workers`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'workers',
                    message: `${node.data.name}: Workers and max concurrent jobs must be >= 1.`,
                });
            }
            break;
        }
        case 'cdn': {
            const c = node.data.config;
            if (c.cacheHitRatio < 0 || c.cacheHitRatio > 0.99) {
                issues.push({
                    id: `${prefix}-cdnHit`,
                    severity: 'error',
                    nodeId: node.id,
                    field: 'cacheHitRatio',
                    message: `${node.data.name}: CDN hit ratio must be between 0 and 0.99.`,
                });
            }
            break;
        }
    }
    return issues;
}
export function validateArchitecture(nodes, edges) {
    const issues = [];
    if (nodes.length === 0) {
        issues.push({
            id: 'empty-arch',
            severity: 'warning',
            message: 'Architecture canvas is empty. Drag components from the library to begin.',
        });
        return issues;
    }
    const incomingCount = new Map();
    const outgoingCount = new Map();
    const nodeMap = new Map();
    for (const node of nodes) {
        nodeMap.set(node.id, node);
        incomingCount.set(node.id, 0);
        outgoingCount.set(node.id, 0);
        issues.push(...validateNodeConfig(node));
    }
    for (const edge of edges) {
        incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
        outgoingCount.set(edge.source, (outgoingCount.get(edge.source) ?? 0) + 1);
        const src = nodeMap.get(edge.source);
        const tgt = nodeMap.get(edge.target);
        if (src && tgt) {
            const check = isValidConnection(src.data.type, tgt.data.type);
            if (!check.valid) {
                issues.push({
                    id: `edge-${edge.id}-invalid`,
                    severity: 'error',
                    edgeId: edge.id,
                    message: check.reason ?? 'Invalid edge connection.',
                });
            }
        }
    }
    // Check disconnected nodes (when more than 1 node exists)
    if (nodes.length > 1) {
        for (const node of nodes) {
            const total = (incomingCount.get(node.id) ?? 0) + (outgoingCount.get(node.id) ?? 0);
            if (total === 0) {
                issues.push({
                    id: `node-${node.id}-disconnected`,
                    severity: 'warning',
                    nodeId: node.id,
                    message: `${node.data.name} is disconnected and will not receive traffic.`,
                });
            }
        }
    }
    // Check entry point
    const hasEntry = nodes.some((n) => n.data.type === 'cdn' ||
        n.data.type === 'load_balancer' ||
        n.data.type === 'app_server');
    if (!hasEntry) {
        issues.push({
            id: 'no-entry-point',
            severity: 'error',
            message: 'Architecture needs at least one CDN, Load Balancer, or Application Server as an entry point.',
        });
    }
    return issues;
}
