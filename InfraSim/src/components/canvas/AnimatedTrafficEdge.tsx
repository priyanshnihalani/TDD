import { useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import { useArchitectureStore } from '@/stores/architectureStore';

export function AnimatedTrafficEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps) {
  const [hovered, setHovered] = useState(false);
  const deleteEdge = useArchitectureStore((s) => s.deleteEdge);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const trafficRps = (data as { trafficRps?: number } | undefined)?.trafficRps;
  const isOverloaded = (data as { isOverloaded?: boolean } | undefined)?.isOverloaded;
  const isActive = typeof trafficRps === 'number' && trafficRps > 0;

  const strokeColor = isOverloaded
    ? '#ef4444'
    : selected
      ? '#2563eb'
      : hovered
        ? '#3b82f6'
        : isActive
          ? '#2563eb'
          : '#94a3b8';

  const showControls = selected || hovered;

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Wide invisible hit target for easy clicking & hovering */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={24}
        className="cursor-pointer"
      />
      <BaseEdge
        id={id}
        path={edgePath}
        interactionWidth={24}
        style={{
          stroke: strokeColor,
          strokeWidth: selected || hovered ? 2.6 : isActive ? 2.2 : 1.8,
          strokeDasharray: isActive ? '6 4' : undefined,
          animation: isActive ? 'dashflow 0.6s linear infinite' : undefined,
        }}
      />
      {isActive && (
        <circle r="3.5" fill={isOverloaded ? '#ef4444' : '#2563eb'}>
          <animateMotion
            dur={isOverloaded ? '0.6s' : '1.1s'}
            repeatCount="indefinite"
            path={edgePath}
          />
        </circle>
      )}
      {(isActive || showControls) && (
        <EdgeLabelRenderer>
          <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="flex items-center gap-1"
          >
            {isActive && (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium shadow-xs ${
                  isOverloaded
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-blue-200 bg-white text-blue-700'
                }`}
              >
                {Math.round(trafficRps)} rps
              </span>
            )}
            {showControls && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteEdge(id);
                }}
                title="Remove connection"
                className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:border-red-300 hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
