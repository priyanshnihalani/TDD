import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Cpu, Plus, Trash2 } from 'lucide-react';
import {
  BloomFilterSim,
  computeKeyChurnPercent,
  evaluateConsistentHashing,
  simulateRaftElection,
  simulateTokenBucket,
} from '@shared/simulation-engine';

type AlgoTab = 'consistent_hash' | 'bloom_filter' | 'token_bucket' | 'raft_consensus';

export function AlgorithmsLabView() {
  const [tab, setTab] = useState<AlgoTab>('consistent_hash');

  // Consistent Hashing State
  const [nodes, setNodes] = useState<string[]>(['cache-1', 'cache-2', 'cache-3']);
  const [vnodes, setVnodes] = useState(50);
  const [keyCount, setKeyCount] = useState(500);

  // Bloom Filter State
  const [bitSize, setBitSize] = useState(128);
  const [hashCount, setHashCount] = useState(3);
  const [insertedItems, setInsertedItems] = useState<string[]>(['user:101', 'user:202', 'url:abc']);
  const [newItem, setNewItem] = useState('');
  const [probeItem, setProbeItem] = useState('user:101');

  // Token Bucket State
  const [bucketCap, setBucketCap] = useState(100);
  const [refillRate, setRefillRate] = useState(40);
  const [burstSize, setBurstSize] = useState(140);

  // Raft State
  const [raftNodesCount, setRaftNodesCount] = useState(5);
  const [crashedIds, setCrashedIds] = useState<string[]>([]);
  const [partitionedIds, setPartitionedIds] = useState<string[]>([]);
  const [raftTerm, setRaftTerm] = useState(1);

  const sampleKeys = useMemo(
    () => Array.from({ length: keyCount }, (_, i) => `key:${i}`),
    [keyCount]
  );

  const hashResult = useMemo(
    () => evaluateConsistentHashing(nodes, sampleKeys, vnodes),
    [nodes, sampleKeys, vnodes]
  );

  const hashIfAdded = useMemo(
    () => evaluateConsistentHashing([...nodes, `cache-${nodes.length + 1}`], sampleKeys, vnodes),
    [nodes, sampleKeys, vnodes]
  );

  const predictedChurn = useMemo(
    () => computeKeyChurnPercent(hashResult.assignments, hashIfAdded.assignments),
    [hashResult.assignments, hashIfAdded.assignments]
  );

  const bloom = useMemo(() => {
    const bf = new BloomFilterSim(bitSize, hashCount);
    for (const item of insertedItems) bf.insert(item);
    return bf;
  }, [bitSize, hashCount, insertedItems]);

  const bloomProbe = bloom.mightContain(probeItem);

  const tokenBucketTicks = useMemo(() => {
    const pattern = [40, 40, burstSize, burstSize, 30, 30, 40, 40];
    return simulateTokenBucket(bucketCap, refillRate, pattern);
  }, [bucketCap, refillRate, burstSize]);

  const raftOutcome = useMemo(
    () => simulateRaftElection(raftNodesCount, crashedIds, partitionedIds, raftTerm),
    [raftNodesCount, crashedIds, partitionedIds, raftTerm]
  );

  const toggleList = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">
          Classic Algorithms & Distributed Consensus Lab
        </h1>
        <p className="text-xs text-slate-500">
          Interactive simulators for Consistent Hashing (Module 14/19), Bloom Filters (Module 19), Token Bucket (Module 8/19), and Raft Leader Election (Module 12).
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'consistent_hash', label: 'Consistent Hashing Ring' },
          { id: 'bloom_filter', label: 'Bloom Filter' },
          { id: 'token_bucket', label: 'Token Bucket Rate Limiter' },
          { id: 'raft_consensus', label: 'Raft Leader Election & Split-Brain' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AlgoTab)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === t.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Consistent Hashing */}
      {tab === 'consistent_hash' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-medium text-slate-700">
                  Virtual Nodes / Server:
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={vnodes}
                    onChange={(e) => setVnodes(Math.max(1, Number(e.target.value)))}
                    className="ml-2 w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  Sample Keys:
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={100}
                    value={keyCount}
                    onChange={(e) => setKeyCount(Math.max(50, Number(e.target.value)))}
                    className="ml-2 w-24 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => setNodes([...nodes, `cache-${nodes.length + 1}`])}
                className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Server Node
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {nodes.map((n) => (
                <div
                  key={n}
                  className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono"
                >
                  <span>
                    {n}: <strong>{hashResult.distribution[n] ?? 0}</strong> keys
                  </span>
                  {nodes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setNodes(nodes.filter((x) => x !== n))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-md border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
              Adding 1 more server moves only <strong>{predictedChurn}%</strong> of keys (ideal ~
              {(100 / (nodes.length + 1)).toFixed(1)}%), compared to ~
              {(100 - 100 / (nodes.length + 1)).toFixed(1)}% with naive modulo hashing (`hash(k) % N`).
            </div>
          </div>
        </div>
      )}

      {/* 2. Bloom Filter */}
      {tab === 'bloom_filter' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="text-xs font-medium text-slate-700">
              Bit Array Size (m):
              <input
                type="number"
                min={16}
                max={256}
                step={16}
                value={bitSize}
                onChange={(e) => setBitSize(Math.min(256, Math.max(16, Number(e.target.value))))}
                className="ml-2 w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Hash Functions (k):
              <input
                type="number"
                min={1}
                max={8}
                value={hashCount}
                onChange={(e) => setHashCount(Math.min(8, Math.max(1, Number(e.target.value))))}
                className="ml-2 w-16 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
              />
            </label>
            <span className="font-mono text-xs text-slate-600">
              Theoretical False-Positive Rate:{' '}
              <strong>{(bloom.theoreticalFalsePositiveRate() * 100).toFixed(2)}%</strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Insert key (e.g. user:999)"
              className="rounded border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (newItem.trim()) {
                  setInsertedItems([...insertedItems, newItem.trim()]);
                  setNewItem('');
                }
              }}
              className="rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Insert
            </button>

            <input
              type="text"
              value={probeItem}
              onChange={(e) => setProbeItem(e.target.value)}
              placeholder="Test membership..."
              className="ml-4 rounded border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            <span
              className={`inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold ${
                bloomProbe.result ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
              }`}
            >
              {bloomProbe.result ? 'Maybe Present (All bits 1)' : 'Definitely Absent (0 bit found)'}
            </span>
          </div>

          {/* Bit Array Visualization */}
          <div className="grid grid-cols-16 gap-1">
            {Array.from(bloom.bits).map((bit, idx) => {
              const highlighted = bloomProbe.indices.includes(idx);
              return (
                <div
                  key={idx}
                  title={`Bit ${idx}: ${bit}`}
                  className={`flex h-6 items-center justify-center rounded font-mono text-[10px] ${
                    highlighted
                      ? 'ring-2 ring-blue-600 bg-blue-100 text-blue-900 font-bold'
                      : bit === 1
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {bit}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Token Bucket */}
      {tab === 'token_bucket' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="text-xs font-medium text-slate-700">
              Bucket Capacity:
              <input
                type="number"
                min={10}
                value={bucketCap}
                onChange={(e) => setBucketCap(Math.max(10, Number(e.target.value)))}
                className="ml-2 w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Refill Rate / sec:
              <input
                type="number"
                min={5}
                value={refillRate}
                onChange={(e) => setRefillRate(Math.max(5, Number(e.target.value)))}
                className="ml-2 w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Burst RPS (t=3s–4s):
              <input
                type="number"
                min={10}
                value={burstSize}
                onChange={(e) => setBurstSize(Math.max(10, Number(e.target.value)))}
                className="ml-2 w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
              />
            </label>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tokenBucketTicks}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="second" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="accepted" name="Accepted" fill="#10b981" />
                <Bar dataKey="rejected" name="Rate Limited (429)" fill="#ef4444" />
                <Bar dataKey="tokensRemaining" name="Tokens Left" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 4. Raft Consensus */}
      {tab === 'raft_consensus' && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-700">
                Cluster Size:
                <select
                  value={raftNodesCount}
                  onChange={(e) => {
                    setRaftNodesCount(Number(e.target.value));
                    setCrashedIds([]);
                    setPartitionedIds([]);
                  }}
                  className="ml-2 rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                >
                  <option value={3}>3 Nodes (Quorum 2)</option>
                  <option value={5}>5 Nodes (Quorum 3)</option>
                  <option value={7}>7 Nodes (Quorum 4)</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => setRaftTerm((t) => t + 1)}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Trigger New Election (Term {raftTerm + 1})
              </button>
            </div>
            <span className="font-mono text-xs text-slate-600">
              Quorum: {raftOutcome.reachableCount}/{raftNodesCount} (need {raftOutcome.quorumNeeded})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {raftOutcome.nodes.map((rn) => (
              <div
                key={rn.id}
                className={`rounded-lg border p-3 text-xs space-y-2 ${
                  rn.role === 'leader'
                    ? 'border-emerald-400 bg-emerald-50/70'
                    : rn.role === 'crashed'
                      ? 'border-red-300 bg-red-50/70'
                      : rn.role === 'partitioned'
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5" />
                    {rn.id}
                  </span>
                  <span className="uppercase text-[10px]">{rn.role}</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleList(crashedIds, setCrashedIds, rn.id)}
                    className="flex-1 rounded border border-slate-200 bg-white py-1 text-[10px] hover:bg-slate-100"
                  >
                    {crashedIds.includes(rn.id) ? 'Recover' : 'Crash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleList(partitionedIds, setPartitionedIds, rn.id)}
                    className="flex-1 rounded border border-slate-200 bg-white py-1 text-[10px] hover:bg-slate-100"
                  >
                    {partitionedIds.includes(rn.id) ? 'Heal Net' : 'Partition'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div
            className={`rounded-md border px-3.5 py-2.5 text-xs ${
              raftOutcome.quorumAchieved
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {raftOutcome.explanation}
          </div>
        </div>
      )}
    </div>
  );
}
