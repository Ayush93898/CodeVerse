import React, { useEffect } from 'react';
import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';

export const ExecutionFlowBar: React.FC = () => {
  const {
    flows,
    flowsLabel,
    activeFlowId,
    flowStepIndex,
    flowPlaying,
    flowSpeedMs,
    setActiveFlowId,
    setFlowStepIndex,
    setFlowPlaying,
    setFlowSpeedMs,
    setVisualizationMode,
    selectNode,
  } = useExplorerStore();

  const activeFlow = flows.find((f) => f.id === activeFlowId) || flows[0] || null;

  useEffect(() => {
    if (!flowPlaying || !activeFlow || activeFlow.steps.length === 0) return;
    const timer = window.setInterval(() => {
      const nextIdx = (flowStepIndex + 1) % activeFlow.steps.length;
      setFlowStepIndex(nextIdx);
      const step = activeFlow.steps[nextIdx];
      if (step) selectNode(step.nodeId, true);
    }, flowSpeedMs);
    return () => window.clearInterval(timer);
  }, [flowPlaying, activeFlow, flowStepIndex, flowSpeedMs, setFlowStepIndex, selectNode]);

  if (!activeFlow || activeFlow.steps.length === 0) {
    return (
      <div className="absolute top-3 md:top-auto md:bottom-20 left-1/2 -translate-x-1/2 w-[92%] max-w-2xl glass-panel border-outline rounded-xl p-3 md:p-gutter-lg z-40 flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-mono-xs text-warning uppercase tracking-wider">
            {flowsLabel}
          </span>
          <button
            type="button"
            aria-label="Close execution flow"
            onClick={() => {
              setFlowPlaying(false);
              setVisualizationMode('universe');
            }}
            className="w-7 h-7 rounded-md bg-surface-container border border-outline hover:border-error/60 flex items-center justify-center text-on-surface-secondary hover:text-on-surface cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="font-body text-body-sm text-on-surface-secondary">
          No multi-step static route or dependency chain could be inferred for this repository.
          Switch to 3D Universe mode to inspect individual file imports.
        </p>
      </div>
    );
  }

  const currentStep = activeFlow.steps[Math.min(flowStepIndex, activeFlow.steps.length - 1)];

  const progressPct = ((flowStepIndex + 1) / Math.max(activeFlow.steps.length, 1)) * 100;

  return (
    <div className="absolute top-2.5 md:top-auto md:bottom-20 left-1/2 -translate-x-1/2 w-[94%] md:w-[92%] max-w-4xl glass-panel border-primary/40 rounded-xl p-2.5 md:px-5 md:py-4 z-40 flex flex-col gap-2 md:gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {flows.length > 1 ? (
            <select
              aria-label="Select execution flow"
              value={activeFlow.id}
              onChange={(e) => setActiveFlowId(e.target.value)}
              className="px-2.5 py-1 rounded-md bg-warning-container text-on-warning-container border border-warning/35 font-mono text-[11px] font-medium focus:outline-none focus:border-warning max-w-[220px] truncate"
            >
              {flows.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.routeBadge || f.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="px-2.5 py-1 rounded-md bg-warning-container text-on-warning-container border border-warning/35 font-mono text-[11px] font-medium whitespace-nowrap">
              {activeFlow.routeBadge || activeFlow.title}
            </span>
          )}
          <span className="hidden sm:inline font-mono text-[11px] text-muted-text whitespace-nowrap">
            {flowsLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] text-secondary tabular-nums mr-1 whitespace-nowrap">
            Step {flowStepIndex + 1} / {activeFlow.steps.length}
          </span>
          <button
            type="button"
            onClick={() =>
              setFlowSpeedMs(flowSpeedMs === 1800 ? 900 : 1800)
            }
            className="px-gutter-xs py-1 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface-secondary hover:text-on-surface cursor-pointer"
            title="Toggle playback speed"
          >
            {flowSpeedMs === 900 ? '2x' : '1x'}
          </button>
          <button
            type="button"
            aria-label="Previous step"
            onClick={() => {
              const prev =
                (flowStepIndex - 1 + activeFlow.steps.length) % activeFlow.steps.length;
              setFlowStepIndex(prev);
              selectNode(activeFlow.steps[prev].nodeId, true);
            }}
            className="w-8 h-8 rounded bg-surface-container border border-outline hover:border-secondary flex items-center justify-center text-on-surface cursor-pointer"
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={flowPlaying ? 'Pause execution flow' : 'Play execution flow'}
            onClick={() => setFlowPlaying(!flowPlaying)}
            className="w-8 h-8 rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover flex items-center justify-center cursor-pointer"
          >
            {flowPlaying ? (
              <Pause className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Next step"
            onClick={() => {
              const next = (flowStepIndex + 1) % activeFlow.steps.length;
              setFlowStepIndex(next);
              selectNode(activeFlow.steps[next].nodeId, true);
            }}
            className="w-8 h-8 rounded bg-surface-container border border-outline hover:border-secondary flex items-center justify-center text-on-surface cursor-pointer"
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Close execution flow"
            title="Exit Flow Mode"
            onClick={() => {
              setFlowPlaying(false);
              setVisualizationMode('universe');
            }}
            className="w-7 h-7 rounded bg-surface-container border border-outline hover:border-error/60 flex items-center justify-center text-on-surface-secondary hover:text-on-surface cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle step progress bar */}
      <div className="h-0.5 w-full bg-outline/60 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary to-secondary transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Connected Sequence */}
      <div className="flex items-center gap-gutter-xs overflow-x-auto pb-1 font-mono text-mono-xs">
        {activeFlow.steps.map((step, idx) => {
          const active = idx === flowStepIndex;
          return (
            <React.Fragment key={step.nodeId}>
              {idx > 0 && <span className="text-on-surface-secondary">→</span>}
              <button
                type="button"
                onClick={() => {
                  setFlowStepIndex(idx);
                  selectNode(step.nodeId, true);
                }}
                className={`px-gutter-sm py-1 rounded border whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-primary-container border-primary text-on-primary-container font-semibold'
                    : 'bg-surface-container border-outline text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                {step.label}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {currentStep && (
        <p className="font-body text-body-sm text-on-surface-secondary">
          Step {currentStep.stepIndex + 1}: {currentStep.description}
        </p>
      )}
    </div>
  );
};
