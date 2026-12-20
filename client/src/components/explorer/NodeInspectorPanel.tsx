import React, { useMemo, useState } from 'react';
import { Code, GitFork, Maximize2, Sparkles, X } from 'lucide-react';
import { FileDetailsResponse, NodeClassification, RelationshipType } from '@codeverse/shared';
import { useExplorerStore } from '../../store/explorerStore';
import { api, ApiClientError } from '../../services/api';
import { MarkdownText } from '../common/MarkdownText';
import {
  formatClassificationLabel,
  getClassificationBadgeClass,
} from '../../utils/graphColors';

type DependencyItem = FileDetailsResponse['outgoingDependencies'][number];

export interface GroupedDependency {
  nodeId: string;
  label: string;
  path: string;
  classification: NodeClassification;
  types: RelationshipType[];
  lines: number[];
}

export function groupDependenciesByNode(deps: DependencyItem[]): GroupedDependency[] {
  const map = new Map<string, GroupedDependency>();
  for (const dep of deps) {
    const existing = map.get(dep.nodeId);
    if (existing) {
      if (!existing.types.includes(dep.type)) {
        existing.types.push(dep.type);
      }
      if (!existing.lines.includes(dep.line)) {
        existing.lines.push(dep.line);
      }
    } else {
      map.set(dep.nodeId, {
        nodeId: dep.nodeId,
        label: dep.label,
        path: dep.path,
        classification: dep.classification,
        types: [dep.type],
        lines: [dep.line],
      });
    }
  }
  return Array.from(map.values()).map((item) => ({
    ...item,
    lines: [...item.lines].sort((a, b) => a - b),
  }));
}

export const NodeInspectorPanel: React.FC = () => {
  const {
    analysisId,
    graph,
    selectedNodeId,
    selectedFileDetails,
    fileDetailsLoading,
    fileDetailsError,
    nodeExplanation,
    explainLoading,
    explainError,
    selectNode,
    setRightPanelTab,
    setImpactResult,
    setImpactLoading,
    impactMaxDepth,
    impactRelationshipTypes,
    setNodeExplanation,
    setExplainLoading,
    setExplainError,
  } = useExplorerStore();

  const [showSource, setShowSource] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [insightCollapsed, setInsightCollapsed] = useState(false);

  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId) || null;

  const groupedIncoming = useMemo(
    () => groupDependenciesByNode(selectedFileDetails?.incomingDependencies || []),
    [selectedFileDetails?.incomingDependencies]
  );
  const groupedOutgoing = useMemo(
    () => groupDependenciesByNode(selectedFileDetails?.outgoingDependencies || []),
    [selectedFileDetails?.outgoingDependencies]
  );

  if (!selectedNode) {
    return (
      <div className="flex-1 p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm">
        <p className="font-headline text-title-md text-on-surface">No Node Selected</p>
        <p className="font-body text-body-sm text-on-surface-secondary">
          Click any file or cluster in the 3D universe or sidebar tree to inspect its imports,
          exports, and source code.
        </p>
      </div>
    );
  }

  const cachedExplanation = nodeExplanation[selectedNode.id];

  async function handleExplainFile() {
    if (!analysisId || !selectedNode) return;
    setExplainError(null);
    setExplainLoading(true);
    try {
      const res = await api.explainNode(analysisId, selectedNode.id);
      setNodeExplanation(selectedNode.id, res.explanation, res.references);
    } catch (err) {
      setExplainError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to generate AI explanation right now.'
      );
    } finally {
      setExplainLoading(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-xl">
      {/* File Header */}
      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            FILE INFORMATION
          </span>
          <span
            className={`px-gutter-sm py-0.5 rounded-full border font-mono text-mono-xs ${getClassificationBadgeClass(
              selectedNode.classification
            )}`}
          >
            {formatClassificationLabel(selectedNode.classification)}
          </span>
        </div>
        <h2 className="font-mono text-headline-sm text-on-surface break-words">
          {selectedNode.label}
        </h2>
        <p className="font-mono text-mono-xs text-on-surface-secondary break-all">
          {selectedNode.path}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-gutter-sm">
        <div className="bg-surface-container border border-outline rounded p-gutter-sm">
          <div className="font-mono text-title-md text-on-surface tabular-nums">
            {selectedNode.loc}
          </div>
          <div className="font-label text-label-sm text-on-surface-secondary">LOC</div>
        </div>
        <div className="bg-surface-container border border-outline rounded p-gutter-sm">
          <div className="font-mono text-title-md text-secondary tabular-nums">
            {selectedNode.importsCount}
          </div>
          <div className="font-label text-label-sm text-on-surface-secondary">Imports</div>
        </div>
        <div className="bg-surface-container border border-outline rounded p-gutter-sm">
          <div className="font-mono text-title-md text-on-primary-container tabular-nums">
            {selectedNode.exportsCount}
          </div>
          <div className="font-label text-label-sm text-on-surface-secondary">Exports</div>
        </div>
      </div>

      {/* AI INSIGHT */}
      <div className="bg-surface-container border border-primary/30 rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <Sparkles className="w-4 h-4 text-on-primary-container" aria-hidden="true" />
            <span className="font-mono text-mono-xs text-on-primary-container uppercase tracking-wider">
              AI INSIGHT
            </span>
          </div>
          {cachedExplanation && (
            <button
              type="button"
              onClick={() => setInsightCollapsed((prev) => !prev)}
              aria-label={insightCollapsed ? 'Show AI insight' : 'Close AI insight'}
              title={insightCollapsed ? 'Show AI insight' : 'Close AI insight'}
              className="inline-flex items-center gap-1 font-mono text-mono-xs text-on-surface-secondary hover:text-on-surface cursor-pointer"
            >
              {insightCollapsed ? (
                <span>Show</span>
              ) : (
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {!insightCollapsed && (
          cachedExplanation ? (
            <MarkdownText
              text={cachedExplanation.text}
              className="font-body text-body-sm text-on-surface-secondary text-pretty leading-relaxed"
            />
          ) : (
            <p className="font-body text-body-sm text-on-surface-secondary text-pretty">
              {selectedNode.description ||
                `Request a Groq-powered architectural summary grounded in ${selectedNode.label} and its verified dependencies.`}
            </p>
          )
        )}

        {explainError && (
          <p className="font-body text-body-sm text-error bg-error-container/50 border border-error/40 rounded px-gutter-sm py-1">
            {explainError}
          </p>
        )}

        <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
          {selectedNode.kind === 'file' && (
            <button
              type="button"
              onClick={handleExplainFile}
              disabled={explainLoading}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-label-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <span>{explainLoading ? 'Explaining...' : 'Explain This File'}</span>
            </button>
          )}
          {selectedNode.kind === 'file' && (
            <button
              type="button"
              onClick={async () => {
                if (!analysisId) return;
                setRightPanelTab('impact');
                setImpactLoading(true);
                try {
                  const res = await api.computeImpact(analysisId, {
                    nodeId: selectedNode.id,
                    maxDepth: impactMaxDepth,
                    relationshipTypes: impactRelationshipTypes,
                  });
                  setImpactResult(res, null);
                } catch (err) {
                  setImpactResult(
                    null,
                    err instanceof ApiClientError ? err.message : 'Unable to compute impact.'
                  );
                } finally {
                  setImpactLoading(false);
                }
              }}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-surface-secondary border border-outline hover:border-secondary font-label text-label-sm text-secondary cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Analyze Impact</span>
            </button>
          )}
          {selectedFileDetails?.sourceCode && (
            <button
              type="button"
              onClick={() => setShowSource((prev) => !prev)}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-surface-secondary border border-outline hover:border-secondary font-label text-label-sm text-on-surface cursor-pointer"
            >
              <Code className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showSource ? 'Hide Source Code' : 'View Source Code'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Source Code Drawer */}
      {showSource && selectedFileDetails?.sourceCode && (
        <div className="shrink-0 bg-surface border border-outline rounded-lg flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-gutter-md py-gutter-xs bg-surface-container border-b border-outline">
            <span className="font-mono text-mono-xs text-on-surface-secondary truncate">
              {selectedNode.label} ({selectedNode.loc} lines)
            </span>
            <div className="flex items-center gap-gutter-sm shrink-0">
              <button
                type="button"
                onClick={() => setSourceModalOpen(true)}
                aria-label="Expand source code"
                title="Expand source code"
                className="inline-flex items-center gap-1 font-mono text-mono-xs text-secondary hover:text-on-surface cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Expand</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSource(false)}
                aria-label="Close source code"
                title="Close source code"
                className="inline-flex items-center justify-center w-6 h-6 rounded hover:bg-surface-secondary text-on-surface-secondary hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="min-h-[240px] max-h-[380px] overflow-auto p-gutter-md font-mono text-mono-xs leading-relaxed text-on-surface">
            <pre className="whitespace-pre">{selectedFileDetails.sourceCode}</pre>
            {selectedFileDetails.sourceTruncated && (
              <p className="text-warning mt-2 font-mono text-mono-xs">
                Source preview truncated for performance.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Full Source Code Modal */}
      {sourceModalOpen && selectedFileDetails?.sourceCode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Source code for ${selectedNode.path}`}
          className="fixed inset-0 z-50 bg-surface/85 backdrop-blur-sm flex items-center justify-center p-gutter-lg md:p-gutter-2xl"
        >
          <div className="w-full max-w-4xl max-h-[85vh] bg-surface-secondary border border-outline rounded-xl flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-outline bg-surface-container">
              <div className="min-w-0">
                <h3 className="font-mono text-title-md text-on-surface truncate">
                  {selectedNode.path}
                </h3>
                <p className="font-mono text-mono-xs text-on-surface-secondary">
                  {selectedNode.loc} lines · {selectedNode.fileType.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSourceModalOpen(false)}
                aria-label="Close source code modal"
                className="w-8 h-8 rounded bg-surface-secondary border border-outline hover:border-secondary flex items-center justify-center text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-gutter-lg font-mono text-mono-sm leading-relaxed text-on-surface bg-surface">
              <pre className="whitespace-pre">{selectedFileDetails.sourceCode}</pre>
            </div>
          </div>
        </div>
      )}

      {/* Exported Symbols */}
      {selectedNode.symbols.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            EXPORTED SYMBOLS
          </span>
          <div className="flex flex-wrap gap-gutter-xs font-mono text-mono-xs">
            {selectedNode.symbols.map((sym) => (
              <span
                key={sym}
                className="px-gutter-sm py-1 rounded bg-surface-container border border-outline text-secondary"
              >
                {sym}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Dependencies */}
      {selectedNode.kind === 'file' && (
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            DEPENDENCIES
          </span>

          {fileDetailsLoading ? (
            <div className="h-16 rounded bg-surface-container animate-pulse" />
          ) : fileDetailsError ? (
            <p className="font-body text-body-sm text-error">{fileDetailsError}</p>
          ) : (
            <>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Incoming ({groupedIncoming.length})
                </span>
                {groupedIncoming.length > 0 ? (
                  groupedIncoming.map((dep) => (
                    <button
                      key={`in-${dep.nodeId}`}
                      type="button"
                      onClick={() => selectNode(dep.nodeId, true)}
                      title={`${dep.path} (line ${dep.lines.join(', ')})`}
                      className="flex flex-col gap-1 px-gutter-sm py-1.5 rounded bg-surface-container border border-outline hover:border-secondary font-mono text-mono-xs text-on-surface cursor-pointer text-left"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="truncate">{dep.label}</span>
                        <span className="text-[10px] text-on-surface-secondary shrink-0">
                          {dep.classification} · L{dep.lines[0]}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {dep.types.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.5 rounded bg-surface-secondary border border-outline text-[10px] text-node-backend"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="font-body text-body-sm text-muted-text">
                    No incoming file dependencies detected.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Outgoing ({groupedOutgoing.length})
                </span>
                {groupedOutgoing.length > 0 ? (
                  groupedOutgoing.map((dep) => (
                    <button
                      key={`out-${dep.nodeId}`}
                      type="button"
                      onClick={() => selectNode(dep.nodeId, true)}
                      title={`${dep.path} (line ${dep.lines.join(', ')})`}
                      className="flex flex-col gap-1 px-gutter-sm py-1.5 rounded bg-surface-container border border-outline hover:border-secondary font-mono text-mono-xs text-on-surface cursor-pointer text-left"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="truncate">{dep.label}</span>
                        <span className="text-[10px] text-on-surface-secondary shrink-0">
                          {dep.classification} · L{dep.lines[0]}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {dep.types.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.5 rounded bg-surface-secondary border border-outline text-[10px] text-node-database"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="font-body text-body-sm text-muted-text">
                    No outgoing internal dependencies detected.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
