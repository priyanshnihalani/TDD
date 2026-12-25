import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { ApiProtocolConfig } from '@shared/types';
import { TECHNOLOGY_LIBRARY } from '@/features/decision-lab/technologyLibraryData';
import { useArchitectureStore } from '@/stores/architectureStore';

export function TechnologyLibraryView() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const addNode = useArchitectureStore((s) => s.addNode);
  const updateNodeConfig = useArchitectureStore((s) => s.updateNodeConfig);
  const updateNodeName = useArchitectureStore((s) => s.updateNodeName);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);

  const filtered = TECHNOLOGY_LIBRARY.filter((t) => {
    const matchesCat = category === 'All' || t.category === category;
    const matchesQuery =
      t.name.toLowerCase().includes(query.toLowerCase()) ||
      t.summary.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const handleAddTech = (entry: (typeof TECHNOLOGY_LIBRARY)[number]) => {
    const id = addNode(entry.nodeType, { x: 320, y: 200 });
    updateNodeName(id, entry.name);
    if (entry.protocolOverride) {
      updateNodeConfig(id, {
        protocol: entry.protocolOverride,
        serialization: entry.protocolOverride === 'grpc' ? 'protobuf' : 'json',
      } as Partial<ApiProtocolConfig>);
    }
    setActiveSection('builder');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Technology Library</h1>
          <p className="text-xs text-slate-500">
            Compare communication protocols and messaging systems, inspect trade-offs, and add them to your canvas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search technologies..."
              className="rounded-md border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Categories</option>
            <option value="Protocol">Protocols</option>
            <option value="Messaging">Messaging & Streaming</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((tech) => (
          <div
            key={tech.id}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {tech.category}
                </span>
                <span className="text-[11px] text-slate-500">
                  Ops: <strong>{tech.operationalComplexity}</strong>
                </span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{tech.name}</h3>
                <p className="mt-1 text-xs text-slate-600">{tech.summary}</p>
              </div>
              <div className="text-[11px] space-y-1">
                <div className="text-emerald-700">
                  <strong>Pros:</strong> {tech.pros.join(' · ')}
                </div>
                <div className="text-rose-700">
                  <strong>Cons:</strong> {tech.cons.join(' · ')}
                </div>
                <div className="text-slate-500">
                  <strong>Best for:</strong> {tech.bestFor.join(', ')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleAddTech(tech)}
              className="mt-4 flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add to Canvas
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
