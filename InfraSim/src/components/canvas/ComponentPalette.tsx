import React from 'react';
import {
  Activity,
  Cpu,
  Database,
  GitFork,
  Globe,
  Layers,
  MessageSquare,
  Monitor,
  PanelLeftClose,
  Plus,
  Radio,
  Server,
  Share2,
  Shield,
  Workflow,
  Zap,
} from 'lucide-react';
import type { ComponentCategory, ComponentType } from '@shared/types';
import { COMPONENT_CATALOG } from '@shared/validators';
import { useArchitectureStore } from '@/stores/architectureStore';

const CATEGORY_ORDER: ComponentCategory[] = [
  'Networking',
  'Compute',
  'Caching',
  'Storage',
  'Messaging',
  'Infrastructure',
];

const ICON_MAP: Record<ComponentType, React.ComponentType<{ className?: string }>> = {
  client_browser: Monitor,
  cdn: Globe,
  load_balancer: GitFork,
  app_server: Server,
  redis_cache: Zap,
  postgres_db: Database,
  message_queue: Layers,
  worker_server: Cpu,
  api_protocol: Share2,
  kafka_cluster: Activity,
  rabbitmq_broker: MessageSquare,
  gcp_pubsub: Radio,
  bullmq_queue: Workflow,
  redis_streams: Layers,
  pattern_node: Shield,
};

export function ComponentPalette() {
  const addNode = useArchitectureStore((s) => s.addNode);
  const nodes = useArchitectureStore((s) => s.nodes);
  const togglePalette = useArchitectureStore((s) => s.togglePalette);

  const onDragStart = (event: React.DragEvent, type: ComponentType) => {
    event.dataTransfer.setData('application/infrasim-node', type);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleQuickAdd = (type: ComponentType) => {
    const offset = (nodes.length % 6) * 35;
    addNode(type, { x: 260 + offset, y: 140 + offset });
  };

  const items = Object.values(COMPONENT_CATALOG);

  return (
    <div className="flex h-full w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-start justify-between border-b border-slate-200 px-3.5 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Component Library
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Drag onto canvas or click + to add
          </p>
        </div>
        <button
          type="button"
          onClick={togglePalette}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="Close Component Library"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {CATEGORY_ORDER.map((category) => {
          const group = items.filter((item) => item.category === category);
          if (group.length === 0) return null;
          return (
            <div key={category}>
              <div className="mb-1.5 px-1 text-[11px] font-semibold text-slate-500">
                {category}
              </div>
              <div className="space-y-1.5">
                {group.map((item) => {
                  const Icon = ICON_MAP[item.type];
                  return (
                    <div
                      key={item.type}
                      draggable
                      onDragStart={(e) => onDragStart(e, item.type)}
                      className="group flex cursor-grab items-center justify-between rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2 transition-colors hover:border-blue-300 hover:bg-blue-50/40 active:cursor-grabbing"
                      title={item.description}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-blue-600" />
                        <span className="truncate text-xs font-medium text-slate-800">
                          {item.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(item.type)}
                        className="rounded p-0.5 text-slate-400 hover:bg-blue-100 hover:text-blue-700"
                        title={`Add ${item.label}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
