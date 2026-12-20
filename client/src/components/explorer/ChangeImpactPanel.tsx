import React from 'react';
import { Eye, EyeOff, GitFork, RotateCcw, Sparkles } from 'lucide-react';
import { RelationshipType } from '@codeverse/shared';
import { useExplorerStore } from '../../store/explorerStore';
import { api, ApiClientError } from '../../services/api';
import { MarkdownText } from '../common/MarkdownText';

const IMPACT_RELATIONSHIP_OPTIONS: Array<{ type: RelationshipType; label: string }> = [
  { type: 'IMPORTS', label: 'IMPORTS' },
  { type: 'RE_EXPORTS', label: 'RE_EXPORTS' },
  { type: 'DYNAMIC_IMPORTS', label: 'DYNAMIC' },
  { type: 'REQUIRES', label: 'REQUIRES' },
  { type: 'CALLS', label: 'CALLS' },
  { type: 'ROUTE_USES', label: 'ROUTE_USES' },
];

export const ChangeImpactPanel: React.FC = () => {
  const {
    analysisId,
    graph,
    selectedNodeId,
    impactResult,
    impactLoading,
    impactError,
    impactMaxDepth,
    impactRelationshipTypes,
    impactHideUnaffected,
    impactExplanation,
    impactExplainLoading,
    impactExplainError,
    selectNode,
    setRightPanelTab,
    setImpactResult,
    setImpactLoading,
    setImpactMaxDepth,
    setImpactRelationshipTypes,
    setImpactHideUnaffected,
    setImpactExplanation,
    setImpactExplainLoading,
    setImpactExplainError,
    clearImpact,
  } = useExplorerStore();

  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId) || null;

  const impactBreakdown = React.useMemo(() => {
    if (!impactResult) return { prod: 0, testOrExample: 0 };
    let prod = 0;
    let testOrExample = 0;
    for (const lvl of impactResult.levels) {
      for (const n of lvl.nodes) {
        const lower = n.path.toLowerCase();
        if (
          n.classification === 'test' ||
          lower.includes('/tests/') ||
          lower.startsWith('tests/') ||
          lower.includes('.test.') ||
          lower.includes('.spec.') ||
          lower.startsWith('examples/') ||
          lower.includes('/examples/')
        ) {
          testOrExample++;
        } else {
          prod++;
        }
      }
    }
    return { prod, testOrExample };
  }, [impactResult]);

  async function runImpact(
    nodeId = selectedNodeId,
    depth = impactMaxDepth,
    relTypes = impactRelationshipTypes
  ) {
    if (!analysisId || !nodeId) return;
    setImpactLoading(true);
    try {
      const res = await api.computeImpact(analysisId, {
        nodeId,
        maxDepth: depth,
        relationshipTypes: relTypes,
      });
      setImpactResult(res, null);
    } catch (err) {
      setImpactResult(
        null,
        err instanceof ApiClientError ? err.message : 'Unable to compute change impact.'
      );
    } finally {
      setImpactLoading(false);
    }
  }

  async function handleExplainImpact() {
    if (!analysisId || !impactResult) return;
    setImpactExplainError(null);
    setImpactExplainLoading(true);
    try {
      const res = await api.explainImpact(analysisId, {
        nodeId: impactResult.selectedNode.id,
        maxDepth: impactMaxDepth,
        relationshipTypes: impactRelationshipTypes,
      });
      const key = `${impactResult.selectedNode.id}:${impactMaxDepth}:${[
        ...impactRelationshipTypes,
      ]
        .sort()
        .join(',')}`;
      setImpactExplanation(key, res.explanation, res.references);
    } catch (err) {
      setImpactExplainError(
        err instanceof ApiClientError ? err.message : 'Unable to explain change impact.'
      );
    } finally {
      setImpactExplainLoading(false);
    }
  }

  function toggleRelationshipType(type: RelationshipType) {
    const exists = impactRelationshipTypes.includes(type);
    const next = exists
      ? impactRelationshipTypes.filter((t) => t !== type)
      : [...impactRelationshipTypes, type];
    if (next.length === 0) return; // Require at least one relationship type
    setImpactRelationshipTypes(next);
    if (impactResult) {
      void runImpact(impactResult.selectedNode.id, impactMaxDepth, next);
    }
  }

  const explainKey = impactResult
    ? `${impactResult.selectedNode.id}:${impactMaxDepth}:${[...impactRelationshipTypes]
        .sort()
        .join(',')}`
    : '';
  const cachedExplain = explainKey ? impactExplanation[explainKey] : undefined;

  return (
    <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            CHANGE IMPACT EXPLORER
          </span>
          {impactResult && (
            <button
              type="button"
              onClick={clearImpact}
              className="inline-flex items-center gap-1 font-mono text-mono-xs text-on-surface-secondary hover:text-on-surface cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
        <p className="font-body text-body-sm text-on-surface-secondary">
          Trace potentially affected files across reverse static dependency hops.
        </p>
      </div>

      {/* Controls: Target + Depth + Relationship Filters */}
      <div className="bg-surface-container border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-mono-xs text-on-surface truncate">
            Target: {selectedNode ? selectedNode.label : 'None selected'}
          </span>
          <button
            type="button"
            disabled={!selectedNode || selectedNode.kind !== 'file' || impactLoading}
            onClick={() => void runImpact()}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
          >
            <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{impactLoading ? 'Analyzing...' : 'Analyze Impact'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-on-surface-secondary">Max Hop Depth</span>
          <div className="inline-flex items-center gap-1" role="group" aria-label="Hop depth">
            {[1, 2, 3, 4, 5].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setImpactMaxDepth(d);
                  if (impactResult) {
                    void runImpact(impactResult.selectedNode.id, d, impactRelationshipTypes);
                  }
                }}
                className={`w-7 h-7 rounded font-mono text-mono-xs cursor-pointer border ${
                  impactMaxDepth === d
                    ? 'bg-primary-container text-on-primary-container border-primary'
                    : 'bg-surface-secondary text-on-surface-secondary border-outline hover:text-on-surface'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-on-surface-secondary">
            Relationship Types
          </span>
          <div className="flex flex-wrap gap-1">
            {IMPACT_RELATIONSHIP_OPTIONS.map((opt) => {
              const active = impactRelationshipTypes.includes(opt.type);
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => toggleRelationshipType(opt.type)}
                  className={`px-gutter-sm py-0.5 rounded-full font-mono text-[10px] border cursor-pointer ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container border-secondary/40'
                      : 'bg-surface-secondary text-on-surface-secondary border-outline'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {impactResult && (
          <button
            type="button"
            onClick={() => setImpactHideUnaffected(!impactHideUnaffected)}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-sm py-1 rounded bg-surface-secondary border border-outline hover:border-secondary font-label text-label-sm text-on-surface cursor-pointer"
          >
            {impactHideUnaffected ? (
              <Eye className="w-3.5 h-3.5 text-secondary" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-on-surface-secondary" />
            )}
            <span>
              {impactHideUnaffected ? 'Show Unaffected Nodes' : 'Hide Unaffected Nodes'}
            </span>
          </button>
        )}
      </div>

      {impactError && (
        <div className="rounded bg-error-container/70 border border-error/50 p-gutter-md font-body text-body-sm text-on-error-container">
          {impactError}
        </div>
      )}

      {impactResult && (
        <>
          {/* Summary Metrics */}
          <div className="grid grid-cols-3 gap-gutter-sm">
            <div className="bg-surface-container border border-secondary/35 rounded-lg p-gutter-sm">
              <div className="font-mono text-title-md text-secondary tabular-nums">
                {impactResult.summary.directDependents}
              </div>
              <div className="font-label text-label-sm text-on-surface-secondary">
                Direct (H1)
              </div>
            </div>
            <div className="bg-surface-container border border-warning/35 rounded-lg p-gutter-sm">
              <div className="font-mono text-title-md text-warning tabular-nums">
                {impactResult.summary.indirectDependents}
              </div>
              <div className="font-label text-label-sm text-on-surface-secondary">
                Indirect
              </div>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-gutter-sm">
              <div className="font-mono text-title-md text-on-surface tabular-nums">
                {impactResult.summary.totalAffectedFiles}
              </div>
              <div className="font-label text-label-sm text-on-surface-secondary">Total</div>
            </div>
          </div>

          {impactResult.summary.totalAffectedFiles > 0 && (
            <div className="flex flex-wrap items-center gap-gutter-xs font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-surface-container border border-primary/35 text-on-primary-container">
                Production: {impactBreakdown.prod}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container border border-outline text-on-surface-secondary">
                Tests &amp; Examples: {impactBreakdown.testOrExample}
              </span>
            </div>
          )}

          {/* Groq AI Impact Explanation */}
          <div className="bg-surface-container border border-primary/30 rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-on-primary-container" aria-hidden="true" />
                <span className="font-mono text-mono-xs text-on-primary-container uppercase tracking-wider">
                  AI Impact Analysis
                </span>
              </div>
              <button
                type="button"
                disabled={impactExplainLoading}
                onClick={() => void handleExplainImpact()}
                className="px-gutter-sm py-1 rounded bg-primary text-on-primary hover:bg-primary-hover font-label text-label-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {impactExplainLoading ? 'Explaining...' : 'Explain Impact'}
              </button>
            </div>

            {impactExplainError && (
              <p className="font-body text-body-sm text-error">{impactExplainError}</p>
            )}

            {cachedExplain && (
              <div className="flex flex-col gap-gutter-sm">
                <MarkdownText
                  text={cachedExplain.text}
                  className="font-body text-body-sm text-on-surface-secondary leading-relaxed"
                />
                {cachedExplain.references.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {cachedExplain.references.map((ref) => (
                      <button
                        key={ref.nodeId}
                        type="button"
                        onClick={() => {
                          selectNode(ref.nodeId, true);
                          setRightPanelTab('inspector');
                        }}
                        className="px-gutter-sm py-0.5 rounded bg-surface-secondary border border-outline hover:border-secondary font-mono text-[11px] text-secondary cursor-pointer"
                      >
                        {ref.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Hop-Grouped Affected Files */}
          {impactResult.levels.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-secondary">
              No static dependents detected within {impactResult.summary.maxDepth} hop(s) for{' '}
              <span className="font-mono text-on-surface">{impactResult.selectedNode.label}</span>.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {impactResult.levels.map((lvl) => (
                <div key={lvl.hop} className="flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                    Hop {lvl.hop} · {lvl.nodes.length} Potentially Affected
                  </span>
                  {lvl.nodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => selectNode(n.id, true)}
                      className="flex flex-col gap-1 px-gutter-sm py-1.5 rounded bg-surface-container border border-outline hover:border-secondary text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="font-mono text-mono-xs text-on-surface truncate">
                          {n.path}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-surface-secondary border border-outline font-mono text-[10px] text-secondary shrink-0">
                          {n.relationshipType}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-on-surface-secondary truncate">
                        via {n.parentPath}
                        {n.sourceLine ? ` (L${n.sourceLine})` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Limitations */}
          <div className="border-t border-outline pt-gutter-sm flex flex-col gap-1">
            {impactResult.limitations.map((lim, idx) => (
              <p key={idx} className="font-body text-[11px] text-muted-text">
                {lim}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
