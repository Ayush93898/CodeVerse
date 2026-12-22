import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Box,
  Compass,
  Crosshair,
  GitBranch,
  GitFork,
  Info,
  Minus,
  Network,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { CodeVerseLogo } from '../components/common/CodeVerseLogo';
import { LeftExplorerSidebar } from '../components/explorer/LeftExplorerSidebar';
import { NodeInspectorPanel } from '../components/explorer/NodeInspectorPanel';
import { RepositoryOverviewPanel } from '../components/explorer/RepositoryOverviewPanel';
import { ChangeImpactPanel } from '../components/explorer/ChangeImpactPanel';
import { ArchitectureTourBar } from '../components/explorer/ArchitectureTourBar';
import { MobileInspectorSheet } from '../components/explorer/MobileInspectorSheet';
import { AiAssistantPanel } from '../components/assistant/AiAssistantPanel';
import { ExecutionFlowBar } from '../components/explorer/ExecutionFlowBar';
import { useExplorerStore } from '../store/explorerStore';
import { api, ApiClientError } from '../services/api';
import { formatClassificationLabel } from '../utils/graphColors';

const LazyUniverseCanvas = React.lazy(() =>
  import('../three/UniverseCanvas').then((m) => ({ default: m.UniverseCanvas }))
);

export const ExplorerPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const {
    graph,
    selectedNodeId,
    hoveredNodeId,
    searchQuery,
    activeFilter,
    showConnections,
    showLabels,
    leftSidebarOpen,
    rightPanelOpen,
    rightPanelTab,
    visualizationMode,
    setAnalysisData,
    selectNode,
    setFileDetails,
    setFileDetailsLoading,
    setSearchQuery,
    setActiveFilter,
    toggleConnections,
    toggleLabels,
    setLeftSidebarOpen,
    setRightPanelOpen,
    setRightPanelTab,
    setVisualizationMode,
    triggerCameraReset,
    triggerCameraZoom,
  } = useExplorerStore();

  const [loading, setLoading] = useState(true);
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    if (!loading) {
      setServerWaking(false);
      return;
    }
    const timer = window.setTimeout(() => setServerWaking(true), 3000);
    return () => window.clearTimeout(timer);
  }, [loading]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);
  const [mobileAiDrawerOpen, setMobileAiDrawerOpen] = useState(false);

  // Load graph & flows
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      api.getGraph(id),
      api.getFlows(id),
      api.getSummary(id).catch(() => null),
    ])
      .then(([graphData, flowsData, summaryData]) => {
        if (cancelled) return;
        setAnalysisData(id, graphData, flowsData.flows, flowsData.label, summaryData);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load repository universe.'
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, setAnalysisData]);

  // Fetch file details when selectedNodeId changes
  useEffect(() => {
    if (!id || !selectedNodeId || !graph) {
      setFileDetails(null);
      return;
    }
    const node = graph.nodes.find((n) => n.id === selectedNodeId);
    if (!node || node.kind !== 'file') {
      setFileDetails(null);
      return;
    }

    let cancelled = false;
    setFileDetailsLoading(true);
    api
      .getFileDetails(id, selectedNodeId)
      .then((details) => {
        if (!cancelled) {
          setFileDetails(details, null);
          setFileDetailsLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFileDetails(
            null,
            err instanceof ApiClientError ? err.message : 'Unable to load file details.'
          );
          setFileDetailsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, selectedNodeId, graph, setFileDetails, setFileDetailsLoading]);

  // Collapse docked sidebars automatically when viewport drops below 1024px (lg)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const syncCompact = (matches: boolean) => {
      if (matches) {
        setLeftSidebarOpen(false);
        setRightPanelOpen(false);
      }
    };
    syncCompact(mq.matches);
    const handler = (e: MediaQueryListEvent) => syncCompact(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [setLeftSidebarOpen, setRightPanelOpen]);

  // Trigger canvas resize during/after sidebar smooth width transitions so no black gap appears
  useEffect(() => {
    const timers = [
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 100),
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 220),
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 340),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [leftSidebarOpen, rightPanelOpen]);

  // Keyboard shortcut Cmd/Ctrl+K for search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLeftSidebarOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setLeftSidebarOpen]);

  const hoveredNode = graph?.nodes.find((n) => n.id === hoveredNodeId) || null;
  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId) || null;

  if (loading) {
    return (
      <div className="bg-bg text-ink min-h-screen flex flex-col items-center justify-center gap-3 p-gutter-lg text-center">
        <CodeVerseLogo size={32} />
        <p className="text-[15px] font-medium text-ink">Loading repository graph…</p>
        {serverWaking && (
          <p role="status" className="text-[13px] text-ink-secondary max-w-[40ch]">
            The server is waking up — this can take a moment on free hosting.
          </p>
        )}
      </div>
    );
  }

  if (loadError || !graph) {
    return (
      <div className="bg-surface text-on-surface min-h-screen flex flex-col items-center justify-center p-gutter-lg">
        <div className="max-w-md w-full bg-surface-container border border-error/50 rounded-lg p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-error">
            <AlertCircle className="w-5 h-5" />
            <h1 className="font-headline text-headline-sm text-on-surface">
              Explorer Unavailable
            </h1>
          </div>
          <p className="font-body text-body-md text-on-surface-secondary">
            {loadError || 'This analysis session has expired or could not be loaded.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface text-on-surface font-body antialiased h-screen flex flex-col overflow-hidden">
      {/* TOP NAVIGATION (Desktop + Mobile Adaptive) */}
      <header className="h-14 border-b border-outline bg-surface-secondary/95 backdrop-blur-md px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-sm z-40 shrink-0">
        <div className="flex items-center gap-gutter-sm md:gap-gutter-md min-w-0">
          <Link
            to="/"
            aria-label="Back to CodeVerse home"
            className="inline-flex items-center gap-gutter-sm shrink-0"
          >
            <span className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container border border-outline text-on-surface-secondary">
              <ArrowLeft className="w-4 h-4" />
            </span>
            <span className="hidden md:inline-flex items-center gap-gutter-sm">
              <CodeVerseLogo size={24} />
              <span className="font-title text-title-md text-on-surface">CodeVerse</span>
            </span>
          </Link>

          <span className="hidden md:inline text-on-surface-secondary" aria-hidden="true">
            /
          </span>

          <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs font-mono text-mono-sm min-w-0">
            <span className="text-on-surface-secondary hidden lg:inline">Explore</span>
            <span className="text-on-surface-secondary hidden lg:inline">/</span>
            <span className="text-on-surface truncate">
              {graph.repository.owner}/{graph.repository.name}
            </span>
          </nav>

          {graph.repository.isDemo && (
            <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-mono-xs shrink-0">
              DEMO DATA
            </span>
          )}
        </div>

        {/* Center Status (Desktop) */}
        <div className="hidden lg:flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface">
            <GitBranch className="w-3.5 h-3.5 text-on-surface-secondary" aria-hidden="true" />
            <span>{graph.repository.branch}</span>
          </span>
          <span
            role="status"
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full border font-mono text-mono-xs ${graph.statistics.isPartial
              ? 'bg-warning-container text-on-warning-container border-warning/30'
              : 'bg-success-container text-on-success-container border-success/30'
              }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${graph.statistics.isPartial ? 'bg-warning' : 'bg-success'
                }`}
              aria-hidden="true"
            />
            <span>
              {graph.statistics.isPartial ? 'Partial' : 'Indexed'} ·{' '}
              {graph.statistics.analyzedFiles} files
            </span>
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => {
              const next = !leftSidebarOpen;
              setLeftSidebarOpen(next);
              if (next && window.innerWidth < 1024) setRightPanelOpen(false);
            }}
            aria-label="Toggle Explorer sidebar"
            aria-expanded={leftSidebarOpen}
            title="Toggle Explorer"
            className={`hidden md:inline-flex items-center justify-center w-9 h-9 rounded border transition-colors cursor-pointer ${leftSidebarOpen
              ? 'bg-surface-container border-secondary/50 text-secondary'
              : 'bg-surface-container border-outline text-on-surface-secondary hover:text-on-surface hover:border-secondary'
              }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !rightPanelOpen || rightPanelTab !== 'inspector';
              setRightPanelTab('inspector');
              setRightPanelOpen(next);
              if (next && window.innerWidth < 1024) setLeftSidebarOpen(false);
            }}
            aria-label="Toggle Node Inspector"
            title="Toggle Inspector"
            className={`hidden md:inline-flex items-center justify-center w-9 h-9 rounded border transition-colors cursor-pointer ${rightPanelOpen && rightPanelTab === 'inspector'
              ? 'bg-surface-container border-secondary/50 text-secondary'
              : 'bg-surface-container border-outline text-on-surface-secondary hover:text-on-surface hover:border-secondary'
              }`}
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setLeftSidebarOpen(true);
              setTimeout(() => searchInputRef.current?.focus(), 50);
            }}
            aria-label="Search files"
            title="Search (Ctrl+K)"
            className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline text-on-surface-secondary hover:text-on-surface hover:border-secondary transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleConnections}
            aria-label="Toggle dependency connections"
            title="Toggle Connections"
            className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded border transition-colors cursor-pointer ${showConnections
              ? 'bg-surface-container border-secondary/50 text-secondary'
              : 'bg-surface-container border-outline text-on-surface-secondary'
              }`}
          >
            <Network className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleLabels}
            aria-label="Toggle node labels"
            title="Toggle Labels"
            className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded border transition-colors cursor-pointer ${showLabels
              ? 'bg-surface-container border-secondary/50 text-secondary'
              : 'bg-surface-container border-outline text-on-surface-secondary'
              }`}
          >
            <Tag className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setRightPanelTab('ai');
              setRightPanelOpen(true);
              if (window.innerWidth < 1024) setLeftSidebarOpen(false);
              setMobileAiDrawerOpen(true);
            }}
            className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-[8px] bg-[#0071E3] text-white hover:bg-[#0077ED] font-label text-label-md font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CodeVerse AI</span>
          </button>

          <button
            type="button"
            onClick={triggerCameraReset}
            aria-label="Reset 3D camera"
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline text-on-surface-secondary shrink-0"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN SPATIAL WORKSPACE */}
      <div className="relative flex-1 flex overflow-hidden">
        {/* Desktop (>= lg) Smooth Docked Left Sidebar, Tablet (< lg) Smooth Overlay Drawer */}
        <div
          onClick={() => setLeftSidebarOpen(false)}
          className={`hidden md:block lg:hidden fixed inset-0 top-14 bg-surface/60 backdrop-blur-[1px] z-20 transition-opacity duration-300 ease-out ${leftSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          aria-hidden="true"
        />
        <div
          aria-hidden={!leftSidebarOpen}
          className={`hidden md:flex h-full lg:static fixed inset-y-0 top-14 left-0 z-30 lg:z-20 overflow-hidden shrink-0 shadow-2xl lg:shadow-none transition-[width,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${leftSidebarOpen
            ? 'w-72 lg:w-72 translate-x-0 opacity-100 pointer-events-auto'
            : 'w-72 lg:w-0 -translate-x-full lg:translate-x-0 opacity-0 pointer-events-none'
            }`}
        >
          <LeftExplorerSidebar graph={graph} searchInputRef={searchInputRef} />
        </div>

        {/* Central 3D Universe Canvas (lazy-loaded so Three.js splits out of initial bundle) */}
        <main className="relative flex-1 bg-surface overflow-hidden flex flex-col">
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-bg text-[14px] text-ink-secondary">
                Loading dependency graph…
              </div>
            }
          >
            <LazyUniverseCanvas graph={graph} />
          </Suspense>

          {/* Desktop Camera Hint */}
          <div className="hidden md:flex absolute top-gutter-lg left-gutter-lg pointer-events-none items-center gap-gutter-sm">
            <span className="px-gutter-md py-1 rounded-full bg-surface-secondary/85 backdrop-blur-md border border-outline font-mono text-mono-xs text-on-surface-secondary">
              Drag to orbit · Scroll to zoom · Click node to inspect
            </span>
          </div>

          {/* Mobile Floating Search & Filter Pills (hidden during Flow mode so 3D graph has maximum space) */}
          {visualizationMode !== 'flow' && (
            <div className="md:hidden absolute top-gutter-md left-gutter-md right-gutter-md flex flex-col gap-gutter-sm z-20">
              <div className="relative flex items-center">
                <label htmlFor="mobile-explorer-search" className="sr-only">
                  Search files or modules
                </label>
                <Search
                  className="w-4 h-4 absolute left-gutter-md text-muted-text pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="mobile-explorer-search"
                  name="mobile-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files or modules..."
                  className="w-full rounded-full bg-surface-secondary/90 backdrop-blur-md border border-outline pl-10 pr-gutter-lg py-gutter-sm font-body text-body-sm text-on-surface placeholder:text-on-surface-secondary focus:border-secondary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-gutter-xs overflow-x-auto pb-1">
                {(['all', 'component', 'route', 'service', 'model'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActiveFilter(f)}
                    className={`px-gutter-md py-1 rounded-full font-label text-label-sm whitespace-nowrap border ${activeFilter === f
                      ? 'bg-primary-container text-on-primary-container border-primary/40'
                      : 'bg-surface-secondary/90 text-on-surface-secondary border-outline'
                      }`}
                  >
                    {f === 'all' ? 'All Nodes' : `${formatClassificationLabel(f)}s`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hover Tooltip (Desktop) */}
          {hoveredNode && (
            <div className="hidden md:flex absolute top-gutter-lg right-gutter-lg pointer-events-none z-30 px-gutter-md py-gutter-sm rounded-lg glass-panel border-secondary/50 flex-col gap-0.5">
              <span className="font-mono text-mono-sm text-on-surface">{hoveredNode.label}</span>
              <span className="font-label text-label-sm text-secondary">
                {formatClassificationLabel(hoveredNode.classification)} · {hoveredNode.loc} LOC
              </span>
            </div>
          )}

          {/* Top-Left Node Legend (Desktop, hidden in Execution Flow mode so it never overlaps bottom controls or flow bar) */}
          {visualizationMode === 'universe' && (
            <div className="hidden lg:flex absolute top-14 left-gutter-lg glass-toolbar rounded-xl px-gutter-md py-gutter-sm flex-col gap-gutter-xs z-20">
              <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
                Node Legend
              </span>
              <div className="grid grid-cols-2 gap-x-gutter-lg gap-y-1 font-mono text-mono-xs text-on-surface-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-module" />
                  Modules
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-component" />
                  Components
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-backend" />
                  Backend
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-database" />
                  Database
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-route" />
                  Routes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-node-utility" />
                  Utilities
                </span>
              </div>
              <div className="pt-1.5 mt-1 border-t border-outline/70 flex flex-col gap-1">
                <span className="font-mono text-[9px] text-muted-text uppercase tracking-wider">
                  Edges
                </span>
                <div className="grid grid-cols-2 gap-x-gutter-lg gap-y-1 font-mono text-[10px] text-on-surface-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-primary rounded-full" />
                    Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-secondary rounded-full" />
                    Flow / Path
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#4A5678] rounded-full" />
                    Imports
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full border border-dashed border-muted-text" />
                    Isolated
                  </span>
                </div>
              </div>
            </div>
          )}

          {visualizationMode === 'impact' && (
            <div className="hidden lg:flex absolute top-14 left-gutter-lg glass-toolbar rounded-xl px-gutter-md py-gutter-sm flex-col gap-gutter-xs z-20">
              <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
                Impact Legend
              </span>
              <div className="grid grid-cols-2 gap-x-gutter-lg gap-y-1 font-mono text-mono-xs text-on-surface-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#2997FF]" />
                  Origin
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
                  Hop 1 Direct
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
                  Hop 2 Indirect
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#A77BFF]" />
                  Hop 3+
                </span>
              </div>
            </div>
          )}

          {/* Guided Architecture Tour Overlay Bar */}
          <ArchitectureTourBar />

          {/* Execution Flow Overlay Bar */}
          {visualizationMode === 'flow' && <ExecutionFlowBar />}

          {/* Floating Bottom Controls (Desktop) */}
          <div className="hidden md:flex absolute bottom-gutter-lg left-1/2 -translate-x-1/2 items-center gap-gutter-sm glass-toolbar rounded-full p-gutter-xs z-20">
            <div role="tablist" aria-label="Explorer visualization mode" className="inline-flex items-center gap-gutter-xs">
              <button
                role="tab"
                aria-selected={visualizationMode === 'universe'}
                type="button"
                onClick={() => setVisualizationMode('universe')}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md cursor-pointer ${visualizationMode === 'universe'
                  ? 'bg-surface-container border border-outline text-on-surface'
                  : 'text-on-surface-secondary hover:text-on-surface'
                  }`}
              >
                3D Universe
              </button>
              <button
                role="tab"
                aria-selected={visualizationMode === 'flow'}
                type="button"
                onClick={() => setVisualizationMode('flow')}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md cursor-pointer ${visualizationMode === 'flow'
                  ? 'bg-primary text-on-primary font-semibold'
                  : 'text-on-surface-secondary hover:text-on-surface'
                  }`}
              >
                Execution Flow
              </button>
              <button
                role="tab"
                aria-selected={visualizationMode === 'impact'}
                type="button"
                onClick={() => {
                  setVisualizationMode('impact');
                  setRightPanelTab('impact');
                }}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md cursor-pointer ${visualizationMode === 'impact'
                  ? 'bg-secondary text-on-secondary font-semibold'
                  : 'text-on-surface-secondary hover:text-on-surface'
                  }`}
              >
                Impact
              </button>
            </div>

            <span className="w-px h-5 bg-outline" aria-hidden="true" />

            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => triggerCameraZoom(1)}
              className="w-8 h-8 rounded-full hover:bg-surface-container text-on-surface-secondary hover:text-on-surface flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => triggerCameraZoom(-1)}
              className="w-8 h-8 rounded-full hover:bg-surface-container text-on-surface-secondary hover:text-on-surface flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Reset camera"
              title="Reset View"
              onClick={triggerCameraReset}
              className="w-8 h-8 rounded-full hover:bg-surface-container text-on-surface-secondary hover:text-secondary flex items-center justify-center cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Node Inspector Bottom Sheet (hidden during Flow mode so 3D flow gets full screen) */}
          {mobileSheetOpen && selectedNode && visualizationMode !== 'flow' && (
            <MobileInspectorSheet onOpenAi={() => setMobileAiDrawerOpen(true)} />
          )}
        </main>

        {/* Desktop (>= lg) Smooth Docked Right Panel, Tablet (< lg) Smooth Overlay Drawer */}
        <div
          onClick={() => setRightPanelOpen(false)}
          className={`hidden md:block lg:hidden fixed inset-0 top-14 bg-surface/60 backdrop-blur-[1px] z-20 transition-opacity duration-300 ease-out ${rightPanelOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          aria-hidden="true"
        />
        <div
          aria-hidden={!rightPanelOpen}
          className={`hidden md:flex h-full lg:static fixed inset-y-0 top-14 right-0 z-30 lg:z-20 overflow-hidden shrink-0 shadow-2xl lg:shadow-none transition-[width,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${rightPanelOpen
            ? 'w-80 xl:w-96 translate-x-0 opacity-100 pointer-events-auto'
            : 'w-80 lg:w-0 translate-x-full lg:translate-x-0 opacity-0 pointer-events-none'
            }`}
        >
          <aside className="w-80 xl:w-96 bg-surface-secondary border-l border-outline flex flex-col shrink-0 h-full overflow-hidden">
            <div className="p-gutter-sm border-b border-outline flex items-center justify-between gap-gutter-xs shrink-0">
              <div role="tablist" aria-label="Right panel view" className="inline-flex items-center p-0.5 rounded bg-surface border border-outline gap-0.5 overflow-x-auto">
                <button
                  role="tab"
                  aria-selected={rightPanelTab === 'overview'}
                  type="button"
                  onClick={() => setRightPanelTab('overview')}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-[12px] cursor-pointer ${rightPanelTab === 'overview'
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                >
                  <Compass className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Overview</span>
                </button>
                <button
                  role="tab"
                  aria-selected={rightPanelTab === 'inspector'}
                  type="button"
                  onClick={() => setRightPanelTab('inspector')}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-[12px] cursor-pointer ${rightPanelTab === 'inspector'
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                >
                  <Info className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Inspect</span>
                </button>
                <button
                  role="tab"
                  aria-selected={rightPanelTab === 'impact'}
                  type="button"
                  onClick={() => setRightPanelTab('impact')}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-[12px] cursor-pointer ${rightPanelTab === 'impact'
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                >
                  <GitFork className="w-3.5 h-3.5 text-warning" aria-hidden="true" />
                  <span>Impact</span>
                </button>
                <button
                  role="tab"
                  aria-selected={rightPanelTab === 'ai'}
                  type="button"
                  onClick={() => setRightPanelTab('ai')}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm font-label text-[12px] cursor-pointer ${rightPanelTab === 'ai'
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>AI</span>
                </button>
              </div>
              <button
                type="button"
                aria-label="Collapse right panel"
                onClick={() => setRightPanelOpen(false)}
                className="w-7 h-7 rounded hover:bg-surface-container text-on-surface-secondary hover:text-on-surface flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rightPanelTab === 'overview' ? (
              <RepositoryOverviewPanel />
            ) : rightPanelTab === 'inspector' ? (
              <NodeInspectorPanel />
            ) : rightPanelTab === 'impact' ? (
              <ChangeImpactPanel />
            ) : (
              <AiAssistantPanel />
            )}
          </aside>
        </div>
      </div>

      {/* Mobile Full-Height AI Drawer */}
      {mobileAiDrawerOpen && (
        <section
          aria-label="CodeVerse AI Assistant"
          className="md:hidden fixed inset-0 bg-surface z-50 flex flex-col"
        >
          <header className="h-14 border-b border-outline bg-surface-secondary px-gutter-lg flex items-center justify-between shrink-0">
            <div className="flex items-center gap-gutter-sm">
              <Sparkles className="w-5 h-5 text-primary" aria-hidden="true" />
              <div>
                <h2 className="font-headline text-title-md text-on-surface">CodeVerse AI</h2>
                <p className="font-body text-label-sm text-on-surface-secondary">
                  Your AI-powered codebase guide.
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close AI Assistant"
              onClick={() => setMobileAiDrawerOpen(false)}
              className="w-10 h-10 rounded bg-surface-container border border-outline flex items-center justify-center text-on-surface cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </header>
          <AiAssistantPanel />
        </section>
      )}

      {/* Mobile Touch-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="Mobile explorer navigation"
        className="md:hidden h-16 border-t border-outline bg-surface-secondary px-gutter-md flex items-center justify-around z-30 shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            setMobileAiDrawerOpen(false);
            setMobileSheetOpen(false);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[64px] py-1 cursor-pointer ${!mobileAiDrawerOpen && !mobileSheetOpen
            ? 'text-secondary'
            : 'text-on-surface-secondary'
            }`}
        >
          <Box className="w-5 h-5" aria-hidden="true" />
          <span className="font-label text-label-sm">Universe</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileAiDrawerOpen(false);
            setMobileSheetOpen((prev) => !prev);
            if (!selectedNode && graph.nodes.length > 0) {
              selectNode(graph.nodes[0].id, false);
            }
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[64px] py-1 cursor-pointer ${mobileSheetOpen && !mobileAiDrawerOpen
            ? 'text-secondary'
            : 'text-on-surface-secondary'
            }`}
        >
          <Info className="w-5 h-5" aria-hidden="true" />
          <span className="font-label text-label-sm">Inspector</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileAiDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[64px] py-1 cursor-pointer ${mobileAiDrawerOpen ? 'text-secondary' : 'text-on-surface-secondary'
            }`}
        >
          <Sparkles className="w-5 h-5" aria-hidden="true" />
          <span className="font-label text-label-sm">AI Guide</span>
        </button>
      </nav>
    </div>
  );
};
