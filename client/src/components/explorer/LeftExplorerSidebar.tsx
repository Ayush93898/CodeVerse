import React, { useMemo } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, Search } from 'lucide-react';
import { CodebaseGraph, GraphNode, NodeClassification } from '@codeverse/shared';
import { useExplorerStore } from '../../store/explorerStore';
import { getClassificationColor } from '../../utils/graphColors';

interface LeftExplorerSidebarProps {
  graph: CodebaseGraph;
  searchInputRef?: React.RefObject<HTMLInputElement>;
}

const FILTER_OPTIONS: Array<{ id: 'all' | NodeClassification; label: string }> = [
  { id: 'all', label: 'All Nodes' },
  { id: 'component', label: 'Components' },
  { id: 'route', label: 'Routes' },
  { id: 'controller', label: 'Controllers' },
  { id: 'service', label: 'Services' },
  { id: 'model', label: 'Models' },
  { id: 'utility', label: 'Utilities' },
];

export const LeftExplorerSidebar: React.FC<LeftExplorerSidebarProps> = ({
  graph,
  searchInputRef,
}) => {
  const {
    selectedNodeId,
    searchQuery,
    activeFilter,
    activeCluster,
    expandedDirs,
    setSearchQuery,
    setActiveFilter,
    setActiveCluster,
    toggleDirExpanded,
    selectNode,
  } = useExplorerStore();

  const fileNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return graph.nodes
      .filter((n) => n.kind === 'file')
      .filter((n) => {
        if (activeCluster && n.cluster !== activeCluster) return false;
        if (activeFilter !== 'all' && n.classification !== activeFilter) return false;
        if (q && !n.label.toLowerCase().includes(q) && !n.path.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [graph.nodes, searchQuery, activeFilter, activeCluster]);

  // Group files by parent directory path for a clean tree
  const groupedByDir = useMemo(() => {
    const groups = new Map<string, GraphNode[]>();
    for (const file of fileNodes) {
      const lastSlash = file.path.lastIndexOf('/');
      const dir = lastSlash >= 0 ? file.path.slice(0, lastSlash) : '.';
      const list = groups.get(dir) || [];
      list.push(file);
      groups.set(dir, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [fileNodes]);

  const summary = useExplorerStore((s) => s.summary);
  const clusterCounts = graph.statistics.clusterCounts || {};
  const isLibrary = summary?.repoKind === 'library';
  const clusters = [
    {
      id: 'frontend',
      label: isLibrary ? 'Examples & UI' : 'Frontend',
      colorClass: 'bg-node-component',
      count: clusterCounts.frontend || 0,
    },
    {
      id: 'backend',
      label: 'Backend',
      colorClass: 'bg-node-backend',
      count: clusterCounts.backend || 0,
    },
    {
      id: 'database',
      label: 'Database',
      colorClass: 'bg-node-database',
      count: clusterCounts.database || 0,
    },
    {
      id: 'utilities',
      label: isLibrary ? 'Core, Middleware & Tests' : 'Config & Utilities',
      colorClass: 'bg-node-utility',
      count: clusterCounts.utilities || 0,
    },
  ].filter((c) => c.count > 0);

  return (
    <aside
      aria-label="Repository explorer"
      className="w-72 bg-surface-secondary border-r border-outline flex flex-col shrink-0 z-20 h-full overflow-hidden"
    >
      <div className="p-gutter-lg border-b border-outline flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            EXPLORER
          </h2>
          <span className="font-mono text-mono-xs text-on-surface-secondary tabular-nums">
            {fileNodes.length} nodes
          </span>
        </div>

        <div className="relative flex items-center">
          <label htmlFor="explorer-sidebar-search" className="sr-only">
            Search files or modules
          </label>
          <Search
            className="w-4 h-4 absolute left-gutter-sm text-on-surface-secondary pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            id="explorer-sidebar-search"
            name="explorer-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files or modules..."
            className="w-full rounded bg-surface border border-outline pl-8 pr-gutter-sm py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-secondary focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-gutter-xs" role="group" aria-label="Node filters">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveFilter(opt.id)}
                className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm cursor-pointer transition-colors duration-state-change ${
                  active
                    ? 'bg-primary-container text-on-primary-container border border-primary/40'
                    : 'bg-surface-container text-on-surface-secondary border border-outline hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-gutter-md flex flex-col gap-gutter-lg">
        {/* Architecture Overview */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between px-gutter-sm">
            <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
              Architecture Overview
            </span>
            {activeCluster && (
              <button
                type="button"
                onClick={() => setActiveCluster(null)}
                className="font-mono text-mono-xs text-secondary hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          {clusters.map((c) => {
            const isActive = activeCluster === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCluster(isActive ? null : c.id)}
                className={`flex items-center justify-between px-gutter-sm py-1.5 rounded text-left transition-colors duration-state-change cursor-pointer ${
                  isActive
                    ? 'bg-primary-container/60 border border-primary/40'
                    : 'hover:bg-surface-container'
                }`}
              >
                <span className="inline-flex items-center gap-gutter-sm font-body text-body-sm text-on-surface">
                  <span className={`w-2 h-2 rounded-full ${c.colorClass}`} />
                  {c.label}
                </span>
                <span className="font-mono text-mono-xs text-on-surface-secondary tabular-nums">
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Repository Structure */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="px-gutter-sm font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
            Repository Structure
          </span>

          {groupedByDir.length === 0 ? (
            <p className="px-gutter-sm py-gutter-md font-body text-body-sm text-on-surface-secondary">
              No matching files found.
            </p>
          ) : (
            <div className="flex flex-col gap-0.5 font-mono text-mono-xs">
              {groupedByDir.map(([dirPath, files]) => {
                const dirKey = `dir:${dirPath}`;
                const isExpanded = expandedDirs[dirKey] !== false;
                return (
                  <div key={dirPath} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => toggleDirExpanded(dirKey)}
                      className="flex items-center gap-gutter-xs px-gutter-xs py-1 text-on-surface-secondary hover:text-on-surface text-left cursor-pointer rounded hover:bg-surface-container/50"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {isExpanded ? (
                        <FolderOpen className="w-3.5 h-3.5 text-secondary shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-on-surface-secondary shrink-0" />
                      )}
                      <span className="truncate">{dirPath === '.' ? 'root/' : `${dirPath}/`}</span>
                    </button>

                    {isExpanded &&
                      files.map((file) => {
                        const isSelected = selectedNodeId === file.id;
                        const dotColor = getClassificationColor(file.classification);
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => selectNode(file.id, true)}
                            className={`pl-gutter-xl pr-gutter-sm py-1.5 rounded flex items-center gap-gutter-xs text-left transition-colors duration-state-change cursor-pointer ${
                              isSelected
                                ? 'bg-primary-container text-on-primary-container border border-primary/40 font-medium'
                                : 'text-on-surface-secondary hover:bg-surface-container hover:text-on-surface'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: dotColor }}
                            />
                            <span className="truncate">{file.label}</span>
                          </button>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
