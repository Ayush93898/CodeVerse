import { create } from 'zustand';
import {
  CodebaseGraph,
  DEFAULT_IMPACT_RELATIONSHIPS,
  ExecutionFlow,
  FileDetailsResponse,
  ImpactResponse,
  NodeClassification,
  RelationshipType,
  SourceReference,
  SummaryResponse,
} from '@codeverse/shared';

export interface AiChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  references?: SourceReference[];
  error?: string;
  evidenceInsufficient?: boolean;
}

export type VisualizationMode = 'universe' | 'flow' | 'impact';
export type RightPanelTab = 'overview' | 'inspector' | 'impact' | 'ai';

interface ExplorerState {
  analysisId: string | null;
  graph: CodebaseGraph | null;
  summary: SummaryResponse | null;
  flows: ExecutionFlow[];
  flowsLabel: string;

  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  selectedFileDetails: FileDetailsResponse | null;
  fileDetailsLoading: boolean;
  fileDetailsError: string | null;

  searchQuery: string;
  activeFilter: 'all' | NodeClassification;
  activeCluster: string | null;
  expandedDirs: Record<string, boolean>;

  showConnections: boolean;
  showLabels: boolean;
  leftSidebarOpen: boolean;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;

  visualizationMode: VisualizationMode;
  activeFlowId: string | null;
  flowStepIndex: number;
  flowPlaying: boolean;
  flowSpeedMs: number;

  // Guided Architecture Tour
  tourActive: boolean;
  tourStepIndex: number;

  // Transitive Change Impact
  impactResult: ImpactResponse | null;
  impactLoading: boolean;
  impactError: string | null;
  impactMaxDepth: number;
  impactRelationshipTypes: RelationshipType[];
  impactHideUnaffected: boolean;
  impactExplanation: Record<string, { text: string; references: SourceReference[] }>;
  impactExplainLoading: boolean;
  impactExplainError: string | null;

  cameraResetCounter: number;
  cameraZoomDelta: number;
  focusRequestCounter: number;

  chatMessages: AiChatEntry[];
  aiLoading: boolean;
  aiError: string | null;
  nodeExplanation: Record<string, { text: string; references: SourceReference[] }>;
  explainLoading: boolean;
  explainError: string | null;

  setAnalysisData: (
    analysisId: string,
    graph: CodebaseGraph,
    flows: ExecutionFlow[],
    flowsLabel: string,
    summary?: SummaryResponse | null
  ) => void;
  setSummary: (summary: SummaryResponse | null) => void;
  selectNode: (nodeId: string | null, focusCamera?: boolean) => void;
  setHoveredNode: (nodeId: string | null) => void;
  setFileDetails: (details: FileDetailsResponse | null, error?: string | null) => void;
  setFileDetailsLoading: (loading: boolean) => void;

  setSearchQuery: (q: string) => void;
  setActiveFilter: (filter: 'all' | NodeClassification) => void;
  setActiveCluster: (cluster: string | null) => void;
  toggleDirExpanded: (dirId: string) => void;

  toggleConnections: () => void;
  toggleLabels: () => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;

  setVisualizationMode: (mode: VisualizationMode) => void;
  setActiveFlowId: (flowId: string | null) => void;
  setFlowStepIndex: (idx: number) => void;
  setFlowPlaying: (playing: boolean) => void;
  setFlowSpeedMs: (ms: number) => void;

  startTour: () => void;
  setTourStepIndex: (idx: number) => void;
  stopTour: () => void;

  setImpactResult: (res: ImpactResponse | null, error?: string | null) => void;
  setImpactLoading: (loading: boolean) => void;
  setImpactMaxDepth: (depth: number) => void;
  setImpactRelationshipTypes: (types: RelationshipType[]) => void;
  setImpactHideUnaffected: (hide: boolean) => void;
  setImpactExplanation: (key: string, text: string, references: SourceReference[]) => void;
  setImpactExplainLoading: (loading: boolean) => void;
  setImpactExplainError: (err: string | null) => void;
  clearImpact: () => void;

  triggerCameraReset: () => void;
  triggerCameraZoom: (delta: number) => void;

  addChatMessage: (msg: AiChatEntry) => void;
  clearChat: () => void;
  setAiLoading: (loading: boolean) => void;
  setAiError: (err: string | null) => void;
  setNodeExplanation: (nodeId: string, text: string, references: SourceReference[]) => void;
  setExplainLoading: (loading: boolean) => void;
  setExplainError: (err: string | null) => void;
  resetExplorer: () => void;
}

export const useExplorerStore = create<ExplorerState>((set, get) => ({
  analysisId: null,
  graph: null,
  summary: null,
  flows: [],
  flowsLabel: 'Static analysis · inferred flow',

  selectedNodeId: null,
  hoveredNodeId: null,
  selectedFileDetails: null,
  fileDetailsLoading: false,
  fileDetailsError: null,

  searchQuery: '',
  activeFilter: 'all',
  activeCluster: null,
  expandedDirs: {},

  showConnections: true,
  showLabels: true,
  leftSidebarOpen: true,
  rightPanelOpen: true,
  rightPanelTab: 'overview',

  visualizationMode: 'universe',
  activeFlowId: null,
  flowStepIndex: 0,
  flowPlaying: false,
  flowSpeedMs: 1800,

  tourActive: false,
  tourStepIndex: 0,

  impactResult: null,
  impactLoading: false,
  impactError: null,
  impactMaxDepth: 3,
  impactRelationshipTypes: DEFAULT_IMPACT_RELATIONSHIPS,
  impactHideUnaffected: false,
  impactExplanation: {},
  impactExplainLoading: false,
  impactExplainError: null,

  cameraResetCounter: 0,
  cameraZoomDelta: 0,
  focusRequestCounter: 0,

  chatMessages: [],
  aiLoading: false,
  aiError: null,
  nodeExplanation: {},
  explainLoading: false,
  explainError: null,

  setAnalysisData: (analysisId, graph, flows, flowsLabel, summary = null) => {
    const initialExpanded: Record<string, boolean> = {};
    for (const node of graph.nodes) {
      if (node.kind === 'directory') {
        initialExpanded[node.id] = true;
      }
    }
    const fileNodes = graph.nodes.filter((n) => n.kind === 'file');
    const isNonExampleSrc = (path: string) =>
      !path.startsWith('examples/') && !path.includes('/examples/') && !path.includes('/tests/') && !path.startsWith('tests/');
    const defaultNode =
      fileNodes.find((n) => n.path === 'src/index.ts' || n.path === 'src/index.tsx') ||
      fileNodes.find((n) => isNonExampleSrc(n.path) && n.classification === 'service') ||
      fileNodes.find((n) => isNonExampleSrc(n.path)) ||
      fileNodes[0] ||
      graph.nodes[0] ||
      null;

    const isCompactViewport =
      typeof window !== 'undefined' && window.innerWidth < 1024;

    set({
      analysisId,
      graph,
      summary,
      flows,
      flowsLabel,
      expandedDirs: initialExpanded,
      selectedNodeId: defaultNode?.id ?? null,
      leftSidebarOpen: !isCompactViewport,
      rightPanelOpen: !isCompactViewport,
      rightPanelTab: summary ? 'overview' : 'inspector',
      visualizationMode: 'universe',
      tourActive: false,
      tourStepIndex: 0,
      impactResult: null,
      impactError: null,
      impactExplanation: {},
      activeFlowId: flows[0]?.id ?? null,
      flowStepIndex: 0,
      flowPlaying: false,
      chatMessages: [],
      nodeExplanation: {},
      aiError: null,
      explainError: null,
    });
  },

  setSummary: (summary) => set({ summary }),

  selectNode: (nodeId, focusCamera = true) =>
    set((state) => ({
      selectedNodeId: nodeId,
      rightPanelOpen: nodeId ? true : state.rightPanelOpen,
      focusRequestCounter: focusCamera ? state.focusRequestCounter + 1 : state.focusRequestCounter,
    })),

  setHoveredNode: (hoveredNodeId) => set({ hoveredNodeId }),
  setFileDetails: (selectedFileDetails, fileDetailsError = null) =>
    set({ selectedFileDetails, fileDetailsError }),
  setFileDetailsLoading: (fileDetailsLoading) => set({ fileDetailsLoading }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setActiveFilter: (activeFilter) => set({ activeFilter }),
  setActiveCluster: (activeCluster) => set({ activeCluster }),
  toggleDirExpanded: (dirId) =>
    set((state) => ({
      expandedDirs: { ...state.expandedDirs, [dirId]: !state.expandedDirs[dirId] },
    })),

  toggleConnections: () => set((state) => ({ showConnections: !state.showConnections })),
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  setLeftSidebarOpen: (leftSidebarOpen) => set({ leftSidebarOpen }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab, rightPanelOpen: true }),

  setVisualizationMode: (visualizationMode) =>
    set({
      visualizationMode,
      flowPlaying: false,
      flowStepIndex: 0,
    }),
  setActiveFlowId: (activeFlowId) => set({ activeFlowId, flowStepIndex: 0 }),
  setFlowStepIndex: (flowStepIndex) => set({ flowStepIndex }),
  setFlowPlaying: (flowPlaying) => set({ flowPlaying }),
  setFlowSpeedMs: (flowSpeedMs) => set({ flowSpeedMs }),

  startTour: () => {
    const steps = get().summary?.tourSteps || [];
    if (steps.length === 0) return;
    set((state) => ({
      tourActive: true,
      tourStepIndex: 0,
      visualizationMode: 'universe',
      selectedNodeId: steps[0].nodeId,
      rightPanelTab: 'inspector',
      rightPanelOpen: true,
      focusRequestCounter: state.focusRequestCounter + 1,
    }));
  },

  setTourStepIndex: (idx) => {
    const steps = get().summary?.tourSteps || [];
    const clamped = Math.max(0, Math.min(idx, steps.length - 1));
    const step = steps[clamped];
    set((state) => ({
      tourStepIndex: clamped,
      selectedNodeId: step ? step.nodeId : state.selectedNodeId,
      focusRequestCounter: step ? state.focusRequestCounter + 1 : state.focusRequestCounter,
    }));
  },

  stopTour: () => set({ tourActive: false }),

  setImpactResult: (impactResult, impactError = null) =>
    set({
      impactResult,
      impactError,
      visualizationMode: impactResult ? 'impact' : 'universe',
    }),
  setImpactLoading: (impactLoading) => set({ impactLoading }),
  setImpactMaxDepth: (impactMaxDepth) => set({ impactMaxDepth }),
  setImpactRelationshipTypes: (impactRelationshipTypes) => set({ impactRelationshipTypes }),
  setImpactHideUnaffected: (impactHideUnaffected) => set({ impactHideUnaffected }),
  setImpactExplanation: (key, text, references) =>
    set((state) => ({
      impactExplanation: {
        ...state.impactExplanation,
        [key]: { text, references },
      },
    })),
  setImpactExplainLoading: (impactExplainLoading) => set({ impactExplainLoading }),
  setImpactExplainError: (impactExplainError) => set({ impactExplainError }),
  clearImpact: () =>
    set({
      impactResult: null,
      impactError: null,
      visualizationMode: 'universe',
      impactHideUnaffected: false,
    }),

  triggerCameraReset: () =>
    set((state) => ({
      cameraResetCounter: state.cameraResetCounter + 1,
      activeCluster: null,
    })),
  triggerCameraZoom: (delta) =>
    set((state) => ({ cameraZoomDelta: state.cameraZoomDelta + delta })),

  addChatMessage: (msg) =>
    set((state) => ({ chatMessages: [...state.chatMessages, msg] })),
  clearChat: () => set({ chatMessages: [], aiError: null }),
  setAiLoading: (aiLoading) => set({ aiLoading }),
  setAiError: (aiError) => set({ aiError }),
  setNodeExplanation: (nodeId, text, references) =>
    set((state) => ({
      nodeExplanation: {
        ...state.nodeExplanation,
        [nodeId]: { text, references },
      },
    })),
  setExplainLoading: (explainLoading) => set({ explainLoading }),
  setExplainError: (explainError) => set({ explainError }),
  resetExplorer: () =>
    set({
      analysisId: null,
      graph: null,
      summary: null,
      flows: [],
      selectedNodeId: null,
      selectedFileDetails: null,
      impactResult: null,
      tourActive: false,
      chatMessages: [],
    }),
}));
