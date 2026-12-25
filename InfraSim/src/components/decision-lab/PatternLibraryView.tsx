import { ArrowRight, Plus, Shield } from 'lucide-react';
import type { DistributedPatternKind, PatternNodeConfig } from '@shared/types';
import { COMMUNICATION_PATTERNS } from '@/features/decision-lab/technologyLibraryData';
import { useArchitectureStore } from '@/stores/architectureStore';

const DISTRIBUTED_PATTERNS: {
  kind: DistributedPatternKind;
  name: string;
  category: 'Resilience' | 'Data' | 'Integration';
  description: string;
}[] = [
  { kind: 'circuit_breaker', name: 'Circuit Breaker', category: 'Resilience', description: 'Trips open when downstream error rate exceeds threshold, fast-failing to allow recovery.' },
  { kind: 'retry_backoff', name: 'Retry w/ Exponential Backoff', category: 'Resilience', description: 'Retries transient failures with configurable attempts, delay, and jitter.' },
  { kind: 'rate_limiter', name: 'Rate Limiter', category: 'Resilience', description: 'Enforces Token/Leaky Bucket RPS and burst capacity limits.' },
  { kind: 'bulkhead', name: 'Bulkhead Isolation', category: 'Resilience', description: 'Isolates concurrency pools so one slow dependency cannot exhaust all threads.' },
  { kind: 'cqrs', name: 'CQRS', category: 'Data', description: 'Separates read and write models to scale read throughput independently.' },
  { kind: 'db_sharding', name: 'Database Sharding', category: 'Data', description: 'Horizontal partitioning across multiple DB shards to scale write & read QPS.' },
  { kind: 'read_write_splitting', name: 'Read/Write Splitting', category: 'Data', description: 'Routes writes to primary and reads to replicas.' },
  { kind: 'transactional_outbox', name: 'Transactional Outbox', category: 'Data', description: 'Reliably publishes domain events alongside DB transactions.' },
  { kind: 'saga', name: 'Saga Pattern', category: 'Data', description: 'Coordinates distributed multi-step transactions with compensating actions.' },
  { kind: 'api_gateway', name: 'API Gateway', category: 'Integration', description: 'Unified edge entry point for routing, auth, and rate limiting.' },
];

export function PatternLibraryView() {
  const addNode = useArchitectureStore((s) => s.addNode);
  const updateNodeConfig = useArchitectureStore((s) => s.updateNodeConfig);
  const updateNodeName = useArchitectureStore((s) => s.updateNodeName);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);

  const handleAddPattern = (p: (typeof DISTRIBUTED_PATTERNS)[number]) => {
    const id = addNode('pattern_node', { x: 400, y: 180 });
    updateNodeName(id, p.name);
    updateNodeConfig(id, {
      patternKind: p.kind,
      category: p.category,
    } as Partial<PatternNodeConfig>);
    setActiveSection('builder');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">
          Communication & Distributed System Patterns
        </h1>
        <p className="text-xs text-slate-500">
          Explore communication models and add executable resilience, data, and integration patterns to your architecture.
        </p>
      </div>

      {/* Communication Patterns */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Communication Patterns
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {COMMUNICATION_PATTERNS.map((cp) => (
            <div key={cp.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{cp.name}</h3>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  {cp.mode}
                </span>
              </div>
              <p className="text-xs text-slate-600">{cp.description}</p>
              <div className="flex flex-wrap items-center gap-1 rounded bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-700">
                {cp.diagramFlow.map((step, idx) => (
                  <span key={step} className="flex items-center gap-1">
                    <span>{step}</span>
                    {idx < cp.diagramFlow.length - 1 && <ArrowRight className="h-3 w-3 text-slate-400" />}
                  </span>
                ))}
              </div>
              <div className="text-[11px] text-slate-600">
                <strong>Performance:</strong> {cp.performanceNotes}
              </div>
              <div className="text-[11px] text-emerald-700">
                <strong>Pros:</strong> {cp.advantages.join(' · ')}
              </div>
              <div className="text-[11px] text-rose-700">
                <strong>Cons:</strong> {cp.disadvantages.join(' · ')}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Executable Distributed Patterns */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Distributed System Pattern Components
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {DISTRIBUTED_PATTERNS.map((p) => (
            <div
              key={p.kind}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Shield className="h-4 w-4 text-slate-600" />
                    {p.name}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    {p.category}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{p.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleAddPattern(p)}
                className="mt-3 flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Pattern to Canvas
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
