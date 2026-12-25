import type { PricingProviderId } from '@shared/types';
import { COMPONENT_CATALOG } from '@shared/validators';
import { useArchitectureStore } from '@/stores/architectureStore';

export function DocumentationView() {
  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">InfraSim Documentation</h1>
          <p className="text-xs text-slate-500">
            Component behaviors, deterministic simulation model, and connection rules.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Deterministic Simulation Model</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            InfraSim evaluates your architecture graph topologically each second of the configured duration.
            Latency uses an M/M/1-inspired queueing curve that increases sharply as component load approaches 100% capacity.
            Cache hits on CDN and Redis bypass downstream origin/database nodes, while cache misses and write traffic propagate downstream.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Supported Infrastructure Components</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {Object.values(COMPONENT_CATALOG).map((comp) => (
              <div key={comp.type} className="rounded-md border border-slate-100 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">{comp.label}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200">
                    {comp.category}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{comp.description}</p>
                <div className="mt-1.5 text-[10px] font-mono text-slate-400">
                  Targets:{' '}
                  {comp.allowedTargets.length > 0
                    ? comp.allowedTargets.map((t) => COMPONENT_CATALOG[t].label).join(', ')
                    : 'Terminal node'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsView() {
  const projectName = useArchitectureStore((s) => s.projectName);
  const setProjectName = useArchitectureStore((s) => s.setProjectName);
  const pricingProfileId = useArchitectureStore((s) => s.pricingProfileId);
  const pricingProfiles = useArchitectureStore((s) => s.pricingProfiles);
  const setPricingProfileId = useArchitectureStore((s) => s.setPricingProfileId);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Workspace Settings</h1>
          <p className="text-xs text-slate-500">
            Configure project metadata and default illustrative pricing profile.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Project Name</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Pricing Profile
            </label>
            <select
              value={pricingProfileId}
              onChange={(e) => setPricingProfileId(e.target.value as PricingProviderId)}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              {Object.values(pricingProfiles).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (v{p.version})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
