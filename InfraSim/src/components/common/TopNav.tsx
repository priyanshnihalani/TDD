import React, { useRef } from 'react';
import {
  Download,
  Play,
  Redo2,
  Save,
  Undo2,
  Upload,
  User,
} from 'lucide-react';
import type { ArchitectureGraph } from '@shared/types';
import { useArchitectureStore } from '@/stores/architectureStore';

export function TopNav({ onRunSimulation }: { onRunSimulation: () => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const projectName = useArchitectureStore((s) => s.projectName);
  const architectureId = useArchitectureStore((s) => s.architectureId);
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const saveStatus = useArchitectureStore((s) => s.saveStatus);
  const past = useArchitectureStore((s) => s.past);
  const future = useArchitectureStore((s) => s.future);
  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);

  const setArchitectureName = useArchitectureStore((s) => s.setArchitectureName);
  const undo = useArchitectureStore((s) => s.undo);
  const redo = useArchitectureStore((s) => s.redo);
  const loadArchitecture = useArchitectureStore((s) => s.loadArchitecture);
  const setSaveStatus = useArchitectureStore((s) => s.setSaveStatus);

  const handleExport = () => {
    const payload: ArchitectureGraph = {
      id: architectureId,
      name: architectureName,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${architectureName.toLowerCase().replace(/\s+/g, '-')}.infrasim.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ArchitectureGraph;
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          loadArchitecture({
            id: parsed.id || `arch-${Date.now()}`,
            name: parsed.name || file.name.replace(/\.json$/, ''),
            nodes: parsed.nodes,
            edges: parsed.edges,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON silently or could surface error
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleQuickSave = () => {
    const payload: ArchitectureGraph = {
      id: architectureId,
      name: architectureName,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    };
    try {
      const existing = JSON.parse(localStorage.getItem('infrasim_saved_archs') || '[]') as ArchitectureGraph[];
      const filtered = existing.filter((a) => a.id !== payload.id);
      localStorage.setItem('infrasim_saved_archs', JSON.stringify([payload, ...filtered]));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('saved');
    }
  };

  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
      {/* Left: Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs font-medium text-slate-500 truncate">{projectName}</span>
        <span className="text-slate-300">/</span>
        <input
          type="text"
          value={architectureName}
          onChange={(e) => setArchitectureName(e.target.value)}
          className="rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
          aria-label="Architecture name"
        />
        <span
          className={`ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            saveStatus === 'saved'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          {saveStatus === 'saved' ? 'Saved' : 'Unsaved'}
        </span>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            className="rounded p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none"
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            className="rounded p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none"
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleQuickSave}
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          title="Save architecture locally"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleImport}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          title="Import JSON"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Import</span>
        </button>

        <button
          type="button"
          onClick={handleExport}
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          title="Export JSON"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
        </button>

        <button
          type="button"
          onClick={onRunSimulation}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Run Simulation</span>
        </button>

        <div
          className="ml-1 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-600"
          title="Architect Profile"
        >
          <User className="h-3.5 w-3.5" />
        </div>
      </div>
    </header>
  );
}
