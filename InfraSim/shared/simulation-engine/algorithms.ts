export function fnv1aHash(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Murmur3 32-bit finalizer (avalanche) for uniform ring distribution on short keys
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

// 1. Consistent Hashing Ring
export interface HashRingResult {
  assignments: Record<string, string>;
  distribution: Record<string, number>;
  ringPointsCount: number;
}

export function evaluateConsistentHashing(
  nodes: string[],
  keys: string[],
  virtualNodes = 50
): HashRingResult {
  if (nodes.length === 0) {
    return { assignments: {}, distribution: {}, ringPointsCount: 0 };
  }

  const ring: { hash: number; nodeId: string }[] = [];
  for (const nodeId of nodes) {
    for (let v = 0; v < virtualNodes; v++) {
      ring.push({ hash: fnv1aHash(`${nodeId}#v${v}`), nodeId });
    }
  }
  ring.sort((a, b) => a.hash - b.hash);

  const assignments: Record<string, string> = {};
  const distribution: Record<string, number> = {};
  for (const n of nodes) distribution[n] = 0;

  for (const key of keys) {
    const keyHash = fnv1aHash(key);
    // Binary search for first ring point >= keyHash
    let lo = 0;
    let hi = ring.length - 1;
    let targetIdx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (ring[mid].hash >= keyHash) {
        targetIdx = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }
    const owner = ring[targetIdx].nodeId;
    assignments[key] = owner;
    distribution[owner] = (distribution[owner] ?? 0) + 1;
  }

  return { assignments, distribution, ringPointsCount: ring.length };
}

export function computeKeyChurnPercent(
  before: Record<string, string>,
  after: Record<string, string>
): number {
  const keys = Object.keys(before);
  if (keys.length === 0) return 0;
  let moved = 0;
  for (const k of keys) {
    if (before[k] !== after[k]) moved += 1;
  }
  return Math.round((moved / keys.length) * 10000) / 100;
}

// 2. Bloom Filter
export class BloomFilterSim {
  readonly bitSize: number;
  readonly hashCount: number;
  readonly bits: Uint8Array;
  insertedCount = 0;

  constructor(bitSize = 128, hashCount = 3) {
    this.bitSize = Math.max(8, bitSize);
    this.hashCount = Math.max(1, hashCount);
    this.bits = new Uint8Array(this.bitSize);
  }

  private getIndices(item: string): number[] {
    const h1 = fnv1aHash(item);
    const h2 = fnv1aHash(`salt:${item}`) | 1;
    const indices: number[] = [];
    for (let i = 0; i < this.hashCount; i++) {
      indices.push(((h1 + i * h2) >>> 0) % this.bitSize);
    }
    return indices;
  }

  insert(item: string): number[] {
    const indices = this.getIndices(item);
    for (const idx of indices) {
      this.bits[idx] = 1;
    }
    this.insertedCount += 1;
    return indices;
  }

  mightContain(item: string): { result: boolean; indices: number[] } {
    const indices = this.getIndices(item);
    const result = indices.every((idx) => this.bits[idx] === 1);
    return { result, indices };
  }

  theoreticalFalsePositiveRate(): number {
    if (this.insertedCount === 0) return 0;
    const exp = Math.exp((-this.hashCount * this.insertedCount) / this.bitSize);
    return Math.round(Math.pow(1 - exp, this.hashCount) * 10000) / 10000;
  }
}

// 3. Token Bucket Rate Limiter
export interface TokenBucketTick {
  second: number;
  incoming: number;
  accepted: number;
  rejected: number;
  tokensRemaining: number;
}

export function simulateTokenBucket(
  capacity: number,
  refillRatePerSec: number,
  incomingSeries: number[]
): TokenBucketTick[] {
  let tokens = capacity;
  return incomingSeries.map((incoming, idx) => {
    tokens = Math.min(capacity, tokens + (idx === 0 ? 0 : refillRatePerSec));
    const accepted = Math.min(incoming, Math.floor(tokens));
    const rejected = Math.max(0, incoming - accepted);
    tokens = Math.max(0, tokens - accepted);
    return {
      second: idx + 1,
      incoming,
      accepted,
      rejected,
      tokensRemaining: Math.round(tokens * 10) / 10,
    };
  });
}

// 4. Raft Consensus & Split-Brain Simulator
export interface RaftNodeState {
  id: string;
  role: 'leader' | 'follower' | 'candidate' | 'crashed' | 'partitioned';
  term: number;
  votesReceived: number;
}

export interface RaftElectionOutcome {
  term: number;
  quorumNeeded: number;
  reachableCount: number;
  leaderId: string | null;
  quorumAchieved: boolean;
  nodes: RaftNodeState[];
  explanation: string;
}

export function simulateRaftElection(
  totalNodes: number,
  crashedIds: string[],
  partitionedIds: string[],
  currentTerm = 1
): RaftElectionOutcome {
  const quorumNeeded = Math.floor(totalNodes / 2) + 1;
  const crashedSet = new Set(crashedIds);
  const partSet = new Set(partitionedIds);

  const nodes: RaftNodeState[] = [];
  const healthyMajorityIds: string[] = [];

  for (let i = 1; i <= totalNodes; i++) {
    const id = `node-${i}`;
    if (crashedSet.has(id)) {
      nodes.push({ id, role: 'crashed', term: currentTerm, votesReceived: 0 });
    } else if (partSet.has(id)) {
      nodes.push({ id, role: 'partitioned', term: currentTerm, votesReceived: 0 });
    } else {
      healthyMajorityIds.push(id);
      nodes.push({ id, role: 'follower', term: currentTerm + 1, votesReceived: 0 });
    }
  }

  const reachableCount = healthyMajorityIds.length;
  const quorumAchieved = reachableCount >= quorumNeeded;
  let leaderId: string | null = null;

  if (quorumAchieved && healthyMajorityIds.length > 0) {
    leaderId = healthyMajorityIds[0];
    for (const n of nodes) {
      if (n.id === leaderId) {
        n.role = 'leader';
        n.votesReceived = reachableCount;
      }
    }
  }

  const explanation = quorumAchieved
    ? `Quorum achieved (${reachableCount}/${totalNodes} reachable >= ${quorumNeeded} required). ${leaderId} elected Leader in Term ${currentTerm + 1}. Partitioned minority cannot elect a conflicting leader (no split-brain).`
    : `No quorum (${reachableCount}/${totalNodes} reachable < ${quorumNeeded} required). Cluster halts writes to preserve consistency (CP behavior).`;

  return {
    term: currentTerm + 1,
    quorumNeeded,
    reachableCount,
    leaderId,
    quorumAchieved,
    nodes,
    explanation,
  };
}
