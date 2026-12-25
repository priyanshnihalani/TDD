import React from 'react';
import {
  Activity,
  BookOpen,
  Boxes,
  Compass,
  Cpu,
  DollarSign,
  FileText,
  FlaskConical,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  Network,
  Settings,
  Shield,
} from 'lucide-react';
import { useArchitectureStore, type NavSection } from '@/stores/architectureStore';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'learning_path', label: 'Learning Path', icon: GraduationCap },
  { id: 'builder', label: 'Architecture Builder', icon: Network },
  { id: 'simulations', label: 'Simulations', icon: Activity },
  { id: 'decision_lab', label: 'Decision Lab', icon: FlaskConical },
  { id: 'algorithms', label: 'Algorithms Lab', icon: Cpu },
  { id: 'tech_library', label: 'Technology Library', icon: Boxes },
  { id: 'pattern_library', label: 'Pattern Library', icon: Shield },
  { id: 'reports', label: 'Decision Reports', icon: FileText },
  { id: 'scenarios', label: 'Scenarios', icon: Compass },
  { id: 'cost', label: 'Cost Explorer', icon: DollarSign },
  { id: 'saved', label: 'Saved Architectures', icon: FolderGit2 },
  { id: 'docs', label: 'Documentation', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const activeSection = useArchitectureStore((s) => s.activeSection);
  const setActiveSection = useArchitectureStore((s) => s.setActiveSection);

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-13 items-center gap-2.5 border-b border-slate-200 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
          IS
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-slate-900">InfraSim</div>
          <div className="text-[10px] font-medium text-slate-400">System Simulator</div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 text-[11px] text-slate-400">
        <div className="font-medium text-slate-600">Design. Stress. Break.</div>
        <div>Deterministic Engine v1.0</div>
      </div>
    </aside>
  );
}
