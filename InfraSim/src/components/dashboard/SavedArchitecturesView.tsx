import { useEffect, useState } from 'react';
import { FolderGit2, Save, Trash2, Upload } from 'lucide-react';
import type { ArchitectureGraph } from '@shared/types';
import { useArchitectureStore } from '@/stores/architectureStore';
import {
  deleteSavedArchitecture,
  fetchSavedArchitectures,
  saveArchitectureRemote,
} from '@/services/apiClient';

export function SavedArchitecturesView() {
  const [items, setItems] = useState<ArchitectureGraph[]>([]);
  const [loading, setLoading] = useState(true);

  const architectureId = useArchitectureStore((s) => s.architectureId);
  const architectureName = useArchitectureStore((s) => s.architectureName);
  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);
  const loadArchitecture = useArchitectureStore((s) => s.loadArchitecture);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);
  const setSaveStatus = useArchitectureStore((s) => s.setSaveStatus);

  const refresh = async () => {
    setLoading(true);
    const data = await fetchSavedArchitectures();
    setItems(data);
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSaveCurrent = async () => {
    const graph: ArchitectureGraph = {
      id: architectureId,
      name: architectureName,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    };
    await saveArchitectureRemote(graph);
    setSaveStatus('saved');
    await refresh();
  };

  const handleDelete = async (id: string) => {
    await deleteSavedArchitecture(id);
    await refresh();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Saved Architectures</h1>
          <p className="text-xs text-slate-500">
            Persist and reload infrastructure designs (syncs with PostgreSQL backend when running, or browser storage offline).
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveCurrent}
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Save className="h-3.5 w-3.5" />
          Save Current Architecture
        </button>
      </div>

      {loading ? (
        <div className="text-xs text-slate-500">Loading saved architectures...</div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <FolderGit2 className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-2 text-sm font-semibold text-slate-800">No Saved Architectures</h3>
          <p className="mt-1 text-xs text-slate-500">
            Click <strong>Save Current Architecture</strong> to store your current design.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((arch) => (
            <div
              key={arch.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{arch.name}</h3>
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  {arch.nodes.length} nodes · {arch.edges.length} edges
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Updated {new Date(arch.updatedAt).toLocaleString()}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    loadArchitecture(arch);
                    setActiveSection('builder');
                  }}
                  className="flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Upload className="h-3 w-3" />
                  Load into Canvas
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(arch.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
