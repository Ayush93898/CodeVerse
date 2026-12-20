import React from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';

export const ArchitectureTourBar: React.FC = () => {
  const {
    summary,
    tourActive,
    tourStepIndex,
    setTourStepIndex,
    stopTour,
  } = useExplorerStore();

  const steps = summary?.tourSteps || [];
  if (!tourActive || steps.length === 0) return null;

  const current = steps[Math.min(tourStepIndex, steps.length - 1)];

  return (
    <div
      role="region"
      aria-label="Guided Architecture Tour"
      className="absolute bottom-20 left-1/2 -translate-x-1/2 w-[92%] max-w-2xl glass-panel border-primary/50 rounded-xl p-gutter-md md:p-gutter-lg z-30 flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <Compass className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider shrink-0">
            Architecture Tour
          </span>
          <span className="px-gutter-sm py-0.5 rounded bg-primary-container text-on-primary-container font-mono text-mono-xs truncate">
            {current.title}
          </span>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <span className="font-mono text-mono-xs text-on-surface-secondary tabular-nums mr-1">
            {tourStepIndex + 1} / {steps.length}
          </span>
          <button
            type="button"
            aria-label="Previous tour step"
            disabled={tourStepIndex === 0}
            onClick={() => setTourStepIndex(tourStepIndex - 1)}
            className="w-7 h-7 rounded bg-surface-container border border-outline hover:border-secondary flex items-center justify-center text-on-surface disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next tour step"
            disabled={tourStepIndex >= steps.length - 1}
            onClick={() => setTourStepIndex(tourStepIndex + 1)}
            className="w-7 h-7 rounded bg-primary text-on-primary hover:bg-primary-hover flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Exit architecture tour"
            onClick={stopTour}
            className="w-7 h-7 rounded bg-surface-container border border-outline hover:border-error text-on-surface-secondary hover:text-error flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <p className="font-mono text-mono-xs text-secondary truncate">{current.path}</p>
      <p className="font-body text-body-sm text-on-surface-secondary text-pretty">
        {current.explanation}
      </p>
    </div>
  );
};
