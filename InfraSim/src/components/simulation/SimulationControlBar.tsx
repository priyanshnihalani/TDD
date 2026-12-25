import { useEffect } from 'react';
import {
  AlertTriangle,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { useSimulationStore } from '@/stores/simulationStore';

export function SimulationControlBar() {
  const result = useSimulationStore((s) => s.result);
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const currentTickIndex = useSimulationStore((s) => s.currentTickIndex);
  const playbackSpeed = useSimulationStore((s) => s.playbackSpeed);
  const trafficProfile = useSimulationStore((s) => s.trafficProfile);
  const failures = useSimulationStore((s) => s.failures);

  const executeSimulation = useSimulationStore((s) => s.executeSimulation);
  const play = useSimulationStore((s) => s.play);
  const pause = useSimulationStore((s) => s.pause);
  const resetPlayback = useSimulationStore((s) => s.resetPlayback);
  const stepForward = useSimulationStore((s) => s.stepForward);
  const setTickIndex = useSimulationStore((s) => s.setTickIndex);
  const setPlaybackSpeed = useSimulationStore((s) => s.setPlaybackSpeed);
  const updateTrafficProfile = useSimulationStore((s) => s.updateTrafficProfile);

  useEffect(() => {
    if (!isPlaying || !result) return;
    const intervalMs = Math.round(1000 / playbackSpeed);
    const timer = setInterval(() => {
      stepForward();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed, result, stepForward]);

  const currentTick = result?.ticks[currentTickIndex];
  const activeFailuresCount = failures.filter((f) => f.enabled).length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5">
      {/* Playback Controls */}
      <div className="flex items-center gap-2">
        {!isPlaying ? (
          <button
            type="button"
            onClick={result ? play : executeSimulation}
            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{result ? 'Resume' : 'Simulate'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={pause}
            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
          >
            <Pause className="h-3.5 w-3.5 fill-current" />
            <span>Pause</span>
          </button>
        )}

        <button
          type="button"
          onClick={stepForward}
          disabled={!result || currentTickIndex >= (result?.ticks.length ?? 1) - 1}
          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          title="Step forward 1s"
        >
          <StepForward className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={resetPlayback}
          disabled={!result}
          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          title="Reset simulation"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() =>
            setPlaybackSpeed(playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 4 : 1)
          }
          className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-mono font-medium text-slate-700 hover:bg-slate-50"
          title="Cycle playback speed"
        >
          <FastForward className="h-3 w-3" />
          {playbackSpeed}x
        </button>
      </div>

      {/* Quick Traffic Controls + Scrubber */}
      <div className="flex flex-1 items-center gap-3 min-w-[260px] max-w-xl">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500">RPS:</span>
          <input
            type="number"
            min={10}
            step={100}
            value={trafficProfile.requestsPerSecond}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!Number.isNaN(v)) updateTrafficProfile({ requestsPerSecond: Math.max(1, v) });
            }}
            className="w-20 rounded border border-slate-200 px-1.5 py-1 font-mono text-xs text-slate-900"
          />
        </div>

        <select
          value={trafficProfile.pattern}
          onChange={(e) =>
            updateTrafficProfile({
              pattern: e.target.value as typeof trafficProfile.pattern,
            })
          }
          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
        >
          <option value="constant">Constant</option>
          <option value="gradual_ramp">Gradual Ramp</option>
          <option value="sudden_spike">Sudden Spike</option>
          <option value="daily_cycle">Daily Cycle</option>
          <option value="random">Seeded Random</option>
        </select>

        {result && (
          <div className="flex flex-1 items-center gap-2">
            <input
              type="range"
              min={0}
              max={Math.max(0, result.ticks.length - 1)}
              value={currentTickIndex}
              onChange={(e) => setTickIndex(parseInt(e.target.value, 10))}
              className="flex-1 accent-blue-600"
            />
            <span className="font-mono text-xs text-slate-600 shrink-0">
              {currentTickIndex + 1}s / {result.ticks.length}s
            </span>
          </div>
        )}
      </div>

      {/* Live Status Readout */}
      <div className="flex items-center gap-3 text-xs font-mono">
        {activeFailuresCount > 0 && (
          <span className="rounded bg-red-50 px-2 py-0.5 text-red-700 font-sans font-medium">
            {activeFailuresCount} Failure(s) Active
          </span>
        )}
        {currentTick ? (
          <>
            <span className="text-slate-600">
              OK: <strong className="text-emerald-700">{Math.round(currentTick.successfulRps)}</strong>
            </span>
            <span className="text-slate-600">
              Err:{' '}
              <strong className={currentTick.errorRatePercent > 0 ? 'text-red-600' : 'text-slate-800'}>
                {currentTick.errorRatePercent.toFixed(1)}%
              </strong>
            </span>
            <span className="text-slate-600">
              P95: <strong className="text-slate-900">{currentTick.p95LatencyMs.toFixed(0)}ms</strong>
            </span>
            {currentTick.bottleneckNodeName && (
              <span className="flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-sans text-[11px] font-medium text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                {currentTick.bottleneckNodeName}
              </span>
            )}
          </>
        ) : (
          <span className="font-sans text-slate-400">Ready to simulate</span>
        )}
      </div>
    </div>
  );
}
