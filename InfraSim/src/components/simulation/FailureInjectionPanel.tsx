import { useState } from 'react';
import { AlertOctagon, Plus, Trash2, ZapOff } from 'lucide-react';
import type { CloudRegion, FailureType } from '@shared/types';
import { useArchitectureStore } from '@/stores/architectureStore';
import { createQuickFailure, useSimulationStore } from '@/stores/simulationStore';

export function FailureInjectionPanel() {
  const nodes = useArchitectureStore((s) => s.nodes);
  const failures = useSimulationStore((s) => s.failures);
  const addFailure = useSimulationStore((s) => s.addFailure);
  const toggleFailure = useSimulationStore((s) => s.toggleFailure);
  const removeFailure = useSimulationStore((s) => s.removeFailure);

  const [selectedType, setSelectedType] = useState<FailureType>('node_crash');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(nodes[0]?.id ?? '');
  const [selectedRegion, setSelectedRegion] = useState<CloudRegion>('us-east');

  const handleAdd = () => {
    const targetNode = nodes.find((n) => n.id === selectedNodeId);
    const labelMap: Record<FailureType, string> = {
      node_crash: `Crash: ${targetNode?.data.name ?? 'Node'}`,
      region_outage: `Region Outage: ${selectedRegion}`,
      network_latency: `Network Latency +150ms${targetNode ? ` (${targetNode.data.name})` : ''}`,
      packet_loss: 'Packet Loss (15%)',
      traffic_spike: 'Sudden 3× Traffic Spike',
      db_connection_exhaustion: 'DB Connection Pool Exhaustion',
    };
    const base = createQuickFailure(
      selectedType,
      labelMap[selectedType],
      selectedType === 'node_crash' || selectedType === 'network_latency'
        ? selectedNodeId || nodes[0]?.id
        : undefined
    );
    addFailure({
      ...base,
      targetRegion: selectedType === 'region_outage' ? selectedRegion : undefined,
    });
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ZapOff className="h-4 w-4 text-red-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Chaos & Failure Injection
          </h3>
        </div>
        <span className="text-[11px] text-slate-400">
          {failures.filter((f) => f.enabled).length} active
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value as FailureType)}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
        >
          <option value="node_crash">Node Outage / Crash</option>
          <option value="region_outage">Full Region Outage</option>
          <option value="network_latency">Network Latency (+150ms)</option>
          <option value="packet_loss">Packet Loss (15%)</option>
          <option value="traffic_spike">3× Traffic Spike</option>
          <option value="db_connection_exhaustion">DB Connection Exhaustion</option>
        </select>

        {selectedType === 'region_outage' && (
          <select
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value as CloudRegion)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="us-east">us-east</option>
            <option value="eu-west">eu-west</option>
            <option value="ap-south">ap-south</option>
          </select>
        )}

        {(selectedType === 'node_crash' || selectedType === 'network_latency') && (
          <select
            value={selectedNodeId}
            onChange={(e) => setSelectedNodeId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.data.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={handleAdd}
          className="flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Inject Failure
        </button>
      </div>

      {failures.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {failures.map((f) => (
            <div
              key={f.id}
              className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs ${
                f.enabled
                  ? 'border-red-200 bg-red-50/70 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={f.enabled}
                  onChange={() => toggleFailure(f.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-red-600"
                />
                <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                <span className="font-medium">{f.label}</span>
              </label>
              <button
                type="button"
                onClick={() => removeFailure(f.id)}
                className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-700"
                title="Remove failure"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
