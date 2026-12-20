import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, GitFork, Route, Sparkles } from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';
import { api, ApiClientError } from '../../services/api';
import { getClassificationColor } from '../../utils/graphColors';
import { groupDependenciesByNode } from './NodeInspectorPanel';

type MobileTab = 'overview' | 'deps' | 'source' | 'impact';

interface MobileInspectorSheetProps {
  onOpenAi: () => void;
}

export const MobileInspectorSheet: React.FC<MobileInspectorSheetProps> = ({ onOpenAi }) => {
  const {
    analysisId,
    graph,
    flows,
    selectedNodeId,
    selectedFileDetails,
    fileDetailsLoading,
    impactResult,
    impactLoading,
    impactError,
    impactMaxDepth,
    impactRelationshipTypes,
    selectNode,
    setImpactResult,
    setImpactLoading,
    setImpactMaxDepth,
    setVisualizationMode,
  } = useExplorerStore();

  const [activeTab, setActiveTab] = useState<MobileTab>('overview');
  const [expanded, setExpanded] = useState(false);

  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId) || null;

  const groupedIncoming = useMemo(
    () => groupDependenciesByNode(selectedFileDetails?.incomingDependencies || []),
    [selectedFileDetails?.incomingDependencies]
  );
  const groupedOutgoing = useMemo(
    () => groupDependenciesByNode(selectedFileDetails?.outgoingDependencies || []),
    [selectedFileDetails?.outgoingDependencies]
  );

  if (!selectedNode) return null;

  async function handleRunMobileImpact(depth = impactMaxDepth) {
    if (!analysisId || !selectedNode || selectedNode.kind !== 'file') return;
    setImpactLoading(true);
    try {
      const res = await api.computeImpact(analysisId, {
        nodeId: selectedNode.id,
        maxDepth: depth,
        relationshipTypes: impactRelationshipTypes,
      });
      setImpactResult(res, null);
    } catch (err) {
      setImpactResult(
        null,
        err instanceof ApiClientError ? err.message : 'Unable to analyze impact.'
      );
    } finally {
      setImpactLoading(false);
    }
  }

  return (
    <section
      aria-label="Selected file inspector"
      className={`md:hidden absolute bottom-0 left-0 right-0 bg-surface-secondary border-t border-outline rounded-t-xl p-gutter-md flex flex-col gap-gutter-sm z-40 transition-[height,max-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-2xl ${
        expanded ? 'h-[74vh]' : 'max-h-[42vh]'
      }`}
    >
      {/* Handle + Expand Toggle */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-label={expanded ? 'Collapse inspector sheet' : 'Expand inspector sheet'}
          className="inline-flex items-center gap-1 text-on-surface-secondary font-mono text-[10px] cursor-pointer"
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          <span>{expanded ? 'Collapse' : 'Expand'}</span>
        </button>

        {flows.length > 0 && (
          <button
            type="button"
            onClick={() => setVisualizationMode('flow')}
            className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-surface-container border border-outline font-mono text-[10px] text-secondary cursor-pointer"
          >
            <Route className="w-3 h-3" aria-hidden="true" />
            <span>Flow</span>
          </button>
        )}
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-gutter-sm">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: getClassificationColor(selectedNode.classification) }}
            />
            <h2 className="font-mono text-title-md text-on-surface truncate">
              {selectedNode.label}
            </h2>
          </div>
          <p className="font-mono text-mono-xs text-on-surface-secondary truncate">
            {selectedNode.path} · {selectedNode.loc} LOC
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAi}
          className="inline-flex items-center gap-1 px-gutter-md py-1.5 rounded bg-primary text-on-primary font-label text-label-sm font-semibold shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ask AI</span>
        </button>
      </div>

      {/* Mobile Inspector Tabs */}
      <div role="tablist" aria-label="Mobile file sections" className="grid grid-cols-4 gap-1 p-0.5 rounded bg-surface border border-outline shrink-0">
        {(['overview', 'deps', 'source', 'impact'] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`py-1 rounded-sm font-label text-[11px] capitalize cursor-pointer ${
              activeTab === tab
                ? 'bg-surface-container text-on-surface font-semibold'
                : 'text-on-surface-secondary'
            }`}
          >
            {tab === 'deps' ? 'Deps' : tab}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-gutter-sm pt-1">
        {activeTab === 'overview' && (
          <>
            <div className="grid grid-cols-3 gap-gutter-xs">
              <div className="bg-surface-container border border-outline rounded p-gutter-xs text-center">
                <div className="font-mono text-title-md text-on-surface tabular-nums">
                  {selectedNode.loc}
                </div>
                <div className="font-label text-[10px] text-on-surface-secondary">LOC</div>
              </div>
              <div className="bg-surface-container border border-outline rounded p-gutter-xs text-center">
                <div className="font-mono text-title-md text-secondary tabular-nums">
                  {selectedNode.importsCount}
                </div>
                <div className="font-label text-[10px] text-on-surface-secondary">Imports</div>
              </div>
              <div className="bg-surface-container border border-outline rounded p-gutter-xs text-center">
                <div className="font-mono text-title-md text-on-primary-container tabular-nums">
                  {selectedNode.exportsCount}
                </div>
                <div className="font-label text-[10px] text-on-surface-secondary">Exports</div>
              </div>
            </div>
            {selectedNode.symbols.length > 0 && (
              <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                {selectedNode.symbols.slice(0, 8).map((sym) => (
                  <span
                    key={sym}
                    className="px-gutter-sm py-0.5 rounded bg-surface-container border border-outline text-secondary"
                  >
                    {sym}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'deps' && (
          <div className="flex flex-col gap-gutter-sm">
            {fileDetailsLoading ? (
              <div className="h-12 rounded bg-surface-container animate-pulse" />
            ) : (
              <>
                <span className="font-mono text-[10px] text-on-surface-secondary uppercase">
                  Incoming ({groupedIncoming.length})
                </span>
                {groupedIncoming.length === 0 ? (
                  <p className="font-body text-body-sm text-muted-text">None detected.</p>
                ) : (
                  groupedIncoming.map((d) => (
                    <button
                      key={`m-in-${d.nodeId}`}
                      type="button"
                      onClick={() => selectNode(d.nodeId, true)}
                      className="flex items-center justify-between px-gutter-sm py-1.5 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface text-left"
                    >
                      <span className="truncate">{d.label}</span>
                      <span className="text-[10px] text-node-backend ml-2 shrink-0">
                        {d.types.join(', ')}
                      </span>
                    </button>
                  ))
                )}
                <span className="font-mono text-[10px] text-on-surface-secondary uppercase pt-1">
                  Outgoing ({groupedOutgoing.length})
                </span>
                {groupedOutgoing.length === 0 ? (
                  <p className="font-body text-body-sm text-muted-text">None detected.</p>
                ) : (
                  groupedOutgoing.map((d) => (
                    <button
                      key={`m-out-${d.nodeId}`}
                      type="button"
                      onClick={() => selectNode(d.nodeId, true)}
                      className="flex items-center justify-between px-gutter-sm py-1.5 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface text-left"
                    >
                      <span className="truncate">{d.label}</span>
                      <span className="text-[10px] text-node-database ml-2 shrink-0">
                        {d.types.join(', ')}
                      </span>
                    </button>
                  ))
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'source' && (
          <div className="bg-surface border border-outline rounded p-gutter-sm overflow-x-auto font-mono text-[11px] leading-relaxed text-on-surface">
            {selectedFileDetails?.sourceCode ? (
              <pre className="whitespace-pre">{selectedFileDetails.sourceCode}</pre>
            ) : (
              <p className="text-on-surface-secondary">
                {fileDetailsLoading ? 'Loading source...' : 'Source preview unavailable.'}
              </p>
            )}
          </div>
        )}

        {activeTab === 'impact' && (
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1">
                {[1, 2, 3].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setImpactMaxDepth(d);
                      void handleRunMobileImpact(d);
                    }}
                    className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                      impactMaxDepth === d
                        ? 'bg-primary-container text-on-primary-container border-primary'
                        : 'bg-surface-container text-on-surface-secondary border-outline'
                    }`}
                  >
                    H{d}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={selectedNode.kind !== 'file' || impactLoading}
                onClick={() => void handleRunMobileImpact()}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-primary text-on-primary font-label text-label-sm font-semibold disabled:opacity-50"
              >
                <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{impactLoading ? 'Analyzing...' : 'Analyze Impact'}</span>
              </button>
            </div>

            {impactError && (
              <p className="font-body text-body-sm text-error">{impactError}</p>
            )}

            {impactResult && (
              <div className="flex flex-col gap-1.5">
                <p className="font-mono text-[11px] text-secondary">
                  {impactResult.summary.totalAffectedFiles} potentially affected (
                  {impactResult.summary.directDependents} direct,{' '}
                  {impactResult.summary.indirectDependents} indirect)
                </p>
                {impactResult.levels.flatMap((l) =>
                  l.nodes.map((n) => (
                    <button
                      key={`m-imp-${n.id}`}
                      type="button"
                      onClick={() => selectNode(n.id, true)}
                      className="flex items-center justify-between px-gutter-sm py-1 rounded bg-surface-container border border-outline font-mono text-[11px] text-on-surface text-left"
                    >
                      <span className="truncate">{n.path}</span>
                      <span className="text-secondary shrink-0 ml-2">H{n.hop}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
