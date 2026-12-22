import React from 'react';
import {
  Compass,
  GitBranch,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';
import { MarkdownText } from '../common/MarkdownText';

export const RepositoryOverviewPanel: React.FC = () => {
  const {
    graph,
    summary,
    selectNode,
    setRightPanelTab,
    startTour,
  } = useExplorerStore();

  if (!graph) return null;

  const repo = summary?.repository || graph.repository;
  const stats = summary?.statistics || graph.statistics;
  const entryPoints = summary?.entryPoints || [];
  const architectureAreas = summary?.architectureAreas || [];
  const recommendations = summary?.explorationRecommendations || [];
  const tourSteps = summary?.tourSteps || [];

  return (
    <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-lg">
      {/* Project Identity */}
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            REPOSITORY OVERVIEW
          </span>
          {summary?.repoKind && (
            <span className="px-gutter-sm py-0.5 rounded-full bg-primary-container text-on-primary-container border border-primary/40 font-mono text-mono-xs uppercase">
              {summary.repoKind}
            </span>
          )}
        </div>
        <h2 className="font-mono text-headline-sm text-on-surface break-words">
          {repo.owner}/{repo.name}
        </h2>
        <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-xs text-on-surface-secondary">
          <span className="inline-flex items-center gap-1">
            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
            {repo.branch}
          </span>
          <span>·</span>
          <span>{repo.commitSha.slice(0, 7)}</span>
          <span>·</span>
          <span>{repo.language}</span>
        </div>
        {repo.description && (
          <p className="font-body text-body-sm text-on-surface-secondary text-pretty pt-1">
            {repo.description}
          </p>
        )}
      </div>

      {/* Start Architecture Tour CTA */}
      {tourSteps.length > 0 && (
        <button
          type="button"
          onClick={startTour}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-label-md font-semibold transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          <span>Start Architecture Tour ({tourSteps.length} stops)</span>
        </button>
      )}

      {/* AI / Static Project Summary */}
      <div className="bg-surface-container border border-primary/30 rounded-lg p-gutter-md flex flex-col gap-gutter-xs min-w-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-xs">
            <Sparkles className="w-4 h-4 text-on-primary-container" aria-hidden="true" />
            <span className="font-mono text-mono-xs text-on-primary-container uppercase tracking-wider">
              {summary?.overviewGeneratedByAi ? 'AI Project Summary' : 'Static Summary'}
            </span>
          </div>
          <span className="font-mono text-[10px] text-on-surface-secondary tabular-nums">
            {stats.analyzedFiles} files · {stats.dependencies} edges
          </span>
        </div>
        {summary?.overview ? (
          <MarkdownText
            text={summary.overview}
            className="font-body text-body-sm text-on-surface-secondary text-pretty leading-relaxed"
          />
        ) : (
          <p className="font-body text-body-sm text-on-surface-secondary">
            Static AST analysis indexed {stats.analyzedFiles} source files and{' '}
            {stats.dependencies} verified dependencies across {stats.directories} directories.
          </p>
        )}
      </div>

      {/* Important Entry Points */}
      {entryPoints.length > 0 && (
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            Important Entry Points
          </span>
          <div className="flex flex-col gap-gutter-xs">
            {entryPoints.map((ep) => (
              <button
                key={ep.nodeId}
                type="button"
                onClick={() => {
                  selectNode(ep.nodeId, true);
                  setRightPanelTab('inspector');
                }}
                className="flex flex-col gap-0.5 px-gutter-sm py-gutter-xs rounded bg-surface-container border border-outline hover:border-secondary text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="font-mono text-mono-xs text-secondary truncate">
                    {ep.path}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface-secondary border border-outline font-mono text-[10px] text-on-surface-secondary shrink-0">
                    {ep.role}
                  </span>
                </div>
                <span className="font-body text-[12px] text-on-surface-secondary">
                  {ep.reason}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Architecture Areas */}
      {architectureAreas.length > 0 && (
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-on-surface-secondary" aria-hidden="true" />
            <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
              Detected Architecture Areas
            </span>
          </div>
          <div className="grid grid-cols-1 gap-gutter-xs">
            {architectureAreas.map((area) => (
              <div
                key={area.id}
                className="px-gutter-sm py-gutter-xs rounded bg-surface-container border border-outline flex flex-col gap-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">{area.label}</span>
                  <span className="font-mono text-mono-xs text-secondary tabular-nums">
                    {area.count}
                  </span>
                </div>
                <span className="font-body text-[12px] text-on-surface-secondary">
                  {area.description}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Exploration Recommendations */}
      {recommendations.length > 0 && (
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-on-surface-secondary" aria-hidden="true" />
            <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
              Where to Start
            </span>
          </div>
          <ol className="flex flex-col gap-gutter-xs pl-1">
            {recommendations.map((rec, i) => (
              <li
                key={i}
                className="flex items-start gap-2 font-body text-body-sm text-on-surface-secondary"
              >
                <span className="font-mono text-mono-xs text-secondary shrink-0 mt-0.5">
                  {i + 1}.
                </span>
                <span>{rec}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
