import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
  Controls,
  MiniMap,
  reconnectEdge,
  useReactFlow,
  ReactFlowProvider,
  type Connection,
  type Edge,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';
import {
  AlertCircle,
  CheckCircle2,
  Maximize2,
  Minimize2,
  PanelLeftOpen,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ComponentType } from '@shared/types';
import { useArchitectureStore } from '@/stores/architectureStore';
import { InfraNodeCard } from '@/components/nodes/InfraNodeCard';
import { AnimatedTrafficEdge } from './AnimatedTrafficEdge';

const nodeTypes: NodeTypes = {
  client_browser: InfraNodeCard,
  cdn: InfraNodeCard,
  load_balancer: InfraNodeCard,
  app_server: InfraNodeCard,
  redis_cache: InfraNodeCard,
  postgres_db: InfraNodeCard,
  message_queue: InfraNodeCard,
  worker_server: InfraNodeCard,
  api_protocol: InfraNodeCard,
  kafka_cluster: InfraNodeCard,
  rabbitmq_broker: InfraNodeCard,
  gcp_pubsub: InfraNodeCard,
  bullmq_queue: InfraNodeCard,
  redis_streams: InfraNodeCard,
  pattern_node: InfraNodeCard,
};

const edgeTypes: EdgeTypes = {
  default: AnimatedTrafficEdge,
};

function CanvasInner() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();

  const nodes = useArchitectureStore((s) => s.nodes);
  const edges = useArchitectureStore((s) => s.edges);
  const onNodesChange = useArchitectureStore((s) => s.onNodesChange);
  const onEdgesChange = useArchitectureStore((s) => s.onEdgesChange);
  const onConnect = useArchitectureStore((s) => s.onConnect);
  const deleteEdge = useArchitectureStore((s) => s.deleteEdge);
  const addNode = useArchitectureStore((s) => s.addNode);
  const setSelectedNodeId = useArchitectureStore((s) => s.setSelectedNodeId);
  const validationIssues = useArchitectureStore((s) => s.validationIssues);
  const connectionError = useArchitectureStore((s) => s.connectionError);
  const clearConnectionError = useArchitectureStore((s) => s.clearConnectionError);
  const resetToStarter = useArchitectureStore((s) => s.resetToStarter);
  const isCanvasFullscreen = useArchitectureStore((s) => s.isCanvasFullscreen);
  const toggleCanvasFullscreen = useArchitectureStore((s) => s.toggleCanvasFullscreen);
  const setCanvasFullscreen = useArchitectureStore((s) => s.setCanvasFullscreen);
  const isPaletteOpen = useArchitectureStore((s) => s.isPaletteOpen);
  const togglePalette = useArchitectureStore((s) => s.togglePalette);

  useEffect(() => {
    if (!isCanvasFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCanvasFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCanvasFullscreen, setCanvasFullscreen]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/infrasim-node') as ComponentType;
      if (!type) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNode(type, position);
    },
    [screenToFlowPosition, addNode]
  );

  const edgeReconnectSuccessful = useRef(true);

  const onReconnectStart = useCallback(() => {
    edgeReconnectSuccessful.current = false;
  }, []);

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      edgeReconnectSuccessful.current = true;
      deleteEdge(oldEdge.id);
      onConnect(newConnection);
    },
    [deleteEdge, onConnect]
  );

  const onReconnectEnd = useCallback(
    (_: MouseEvent | TouchEvent, edge: Edge) => {
      if (!edgeReconnectSuccessful.current) {
        deleteEdge(edge.id);
      }
      edgeReconnectSuccessful.current = true;
    },
    [deleteEdge]
  );

  // Keep reconnectEdge imported for type/compat
  void reconnectEdge;

  const rfEdges = useMemo(
    () =>
      edges.map((e) => ({
        ...e,
        type: 'default',
        data: {
          trafficRps: e.trafficRps,
          isOverloaded: e.isOverloaded,
        },
      })),
    [edges]
  );

  const errorCount = validationIssues.filter((i) => i.severity === 'error').length;
  const warningCount = validationIssues.filter((i) => i.severity === 'warning').length;

  return (
    <div ref={wrapperRef} className="relative flex-1 h-full bg-slate-50">
      {/* Top Floating Canvas Toolbar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-center justify-between">
        <div className="pointer-events-auto flex items-center gap-2">
          {(!isPaletteOpen || isCanvasFullscreen) && (
            <button
              type="button"
              onClick={() => {
                if (isCanvasFullscreen) setCanvasFullscreen(false);
                if (!isPaletteOpen) togglePalette();
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50"
              title="Open Component Library"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
              Components
            </button>
          )}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 shadow-xs backdrop-blur-xs">
          {errorCount === 0 && warningCount === 0 ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Architecture Valid ({nodes.length} nodes, {edges.length} edges)
            </span>
          ) : (
            <span
              title={validationIssues.map((i) => `• ${i.message}`).join('\n')}
              className={`flex items-center gap-1.5 text-xs font-medium ${
                errorCount > 0 ? 'text-red-600' : 'text-amber-700'
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {errorCount} error(s), {warningCount} warning(s)
            </span>
          )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={resetToStarter}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50"
            title="Reset to starter architecture"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Canvas
          </button>
          <button
            type="button"
            onClick={toggleCanvasFullscreen}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50"
            title={isCanvasFullscreen ? 'Exit Full Screen (Esc)' : 'Expand Canvas to Full Screen'}
          >
            {isCanvasFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit Full Screen
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Full Screen
              </>
            )}
          </button>
        </div>
      </div>

      {/* Connection Error Banner */}
      {connectionError && (
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 shadow-md">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{connectionError}</span>
          <button
            type="button"
            onClick={clearConnectionError}
            className="ml-1 rounded p-0.5 hover:bg-red-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ReactFlow
        nodes={nodes as any}
        edges={rfEdges as any}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onReconnectStart={onReconnectStart}
        onReconnect={onReconnect}
        onReconnectEnd={onReconnectEnd}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={(_, node) => setSelectedNodeId(node.id)}
        onPaneClick={() => setSelectedNodeId(null)}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={32}
        connectionLineType={ConnectionLineType.SmoothStep}
        connectionLineStyle={{ stroke: '#2563eb', strokeWidth: 2 }}
        fitView
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#cbd5e1" />
        <Controls />
        <MiniMap
          nodeColor={(n) => {
            const health = (n.data as { healthStatus?: string })?.healthStatus;
            if (health === 'overloaded' || health === 'failed') return '#ef4444';
            if (health === 'degraded') return '#f59e0b';
            return '#3b82f6';
          }}
          maskColor="rgba(241, 245, 249, 0.7)"
        />
      </ReactFlow>
    </div>
  );
}

export function ArchitectureCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
