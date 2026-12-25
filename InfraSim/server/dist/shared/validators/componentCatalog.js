export const COMPONENT_CATALOG = {
    cdn: {
        type: 'cdn',
        label: 'CDN',
        category: 'Networking',
        description: 'Edge content delivery network that caches static assets and reduces origin load.',
        defaultConfig: {
            cacheHitRatio: 0.75,
            bandwidthGbps: 10,
            cacheTtlSec: 3600,
            geoDistribution: 'global_edge',
        },
        allowedTargets: ['load_balancer', 'app_server'],
    },
    load_balancer: {
        type: 'load_balancer',
        label: 'Load Balancer',
        category: 'Networking',
        description: 'Distributes incoming requests across healthy application server instances.',
        defaultConfig: {
            algorithm: 'round_robin',
            maxConnections: 10000,
            healthCheckIntervalSec: 10,
            healthCheckEnabled: true,
            timeoutMs: 3000,
            instances: 2,
        },
        allowedTargets: ['app_server', 'load_balancer'],
    },
    app_server: {
        type: 'app_server',
        label: 'Application Server',
        category: 'Compute',
        description: 'Processes business logic, communicates with caches, databases, and queues.',
        defaultConfig: {
            instanceType: 'medium',
            cpuCores: 4,
            ramGb: 8,
            maxConcurrentRequests: 250,
            processingTimeMs: 25,
            maxRps: 600,
            replicas: 2,
            autoScalingEnabled: false,
            minReplicas: 2,
            maxReplicas: 8,
            cpuScalingThreshold: 70,
            scaleDownThreshold: 30,
            scalingCooldownSec: 15,
        },
        allowedTargets: ['redis_cache', 'postgres_db', 'message_queue', 'app_server'],
    },
    redis_cache: {
        type: 'redis_cache',
        label: 'Redis Cache',
        category: 'Caching',
        description: 'In-memory key-value store. Cache hits return fast; misses forward to database.',
        defaultConfig: {
            instanceSize: 'cache.t3.small',
            memorySizeGb: 4,
            cacheHitRatio: 0.8,
            ttlSec: 300,
            maxConnections: 5000,
        },
        allowedTargets: ['postgres_db'],
    },
    postgres_db: {
        type: 'postgres_db',
        label: 'PostgreSQL DB',
        category: 'Storage',
        description: 'Relational database supporting primary writes and optional read replicas.',
        defaultConfig: {
            instanceSize: 'db.m6i.large',
            cpuCores: 4,
            ramGb: 16,
            maxConnections: 200,
            maxQps: 1500,
            storageCapacityGb: 100,
            readWriteRatio: 0.8,
            readReplicas: 1,
        },
        allowedTargets: [],
    },
    message_queue: {
        type: 'message_queue',
        label: 'Message Queue',
        category: 'Messaging',
        description: 'Decouples asynchronous background jobs with buffering, retries, and DLQ.',
        defaultConfig: {
            queueType: 'standard',
            maxQueueSize: 50000,
            messageProcessingRate: 1000,
            workers: 2,
            retryLimit: 3,
            dlqEnabled: true,
        },
        allowedTargets: ['worker_server'],
    },
    worker_server: {
        type: 'worker_server',
        label: 'Worker Server',
        category: 'Infrastructure',
        description: 'Consumes queued messages and executes background processing jobs.',
        defaultConfig: {
            cpuCores: 2,
            ramGb: 4,
            processingTimeMs: 40,
            workers: 4,
            maxConcurrentJobs: 100,
        },
        allowedTargets: ['postgres_db', 'redis_cache'],
    },
};
export function cloneDefaultConfig(type) {
    return JSON.parse(JSON.stringify(COMPONENT_CATALOG[type].defaultConfig));
}
export function calculateNodeCapacityRps(type, config) {
    switch (type) {
        case 'cdn': {
            const c = config;
            return Math.round(c.bandwidthGbps * 2500);
        }
        case 'load_balancer': {
            const c = config;
            return Math.round(c.maxConnections * c.instances * 0.8);
        }
        case 'app_server': {
            const c = config;
            return Math.round(c.maxRps * c.replicas);
        }
        case 'redis_cache': {
            const c = config;
            return Math.round(c.maxConnections * 4);
        }
        case 'postgres_db': {
            const c = config;
            // Read replicas scale read capacity
            const readFraction = c.readWriteRatio;
            const writeFraction = 1 - readFraction;
            const effectiveMultiplier = readFraction * (1 + c.readReplicas * 0.85) + writeFraction;
            return Math.round(c.maxQps * effectiveMultiplier);
        }
        case 'message_queue': {
            const c = config;
            return Math.round(c.messageProcessingRate * Math.max(1, c.workers * 0.5));
        }
        case 'worker_server': {
            const c = config;
            const perWorkerRps = 1000 / Math.max(1, c.processingTimeMs);
            return Math.round(perWorkerRps * c.workers * 10);
        }
    }
}
