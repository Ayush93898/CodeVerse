import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import { CodebaseGraph } from '@codeverse/shared';
import { useExplorerStore } from '../store/explorerStore';
import { computeDeterministicLayout } from './layoutEngine';
import { NodeRenderer } from './NodeRenderer';
import { EdgeRenderer } from './EdgeRenderer';
import { ParticleEffects } from './ParticleEffects';
import { CameraController } from './CameraController';

interface UniverseCanvasProps {
  graph: CodebaseGraph;
}

export const UniverseCanvas: React.FC<UniverseCanvasProps> = ({ graph }) => {
  const {
    selectedNodeId,
    hoveredNodeId,
    searchQuery,
    activeFilter,
    activeCluster,
    showConnections,
    showLabels,
    visualizationMode,
    flows,
    activeFlowId,
    flowStepIndex,
    impactResult,
    impactHideUnaffected,
    cameraResetCounter,
    cameraZoomDelta,
    focusRequestCounter,
    selectNode,
    setHoveredNode,
  } = useExplorerStore();

  const [edgeBudget, setEdgeBudget] = useState<{ rendered: number; hidden: number }>({
    rendered: 0,
    hidden: 0,
  });

  const layout = useMemo(() => computeDeterministicLayout(graph), [graph]);

  const impactHopMap = useMemo(() => {
    const map = new Map<string, number>();
    if (visualizationMode !== 'impact' || !impactResult) return map;
    map.set(impactResult.selectedNode.id, 0);
    for (const lvl of impactResult.levels) {
      for (const n of lvl.nodes) {
        map.set(n.id, lvl.hop);
      }
    }
    return map;
  }, [visualizationMode, impactResult]);

  const impactEdgePairs = useMemo(() => {
    const set = new Set<string>();
    if (visualizationMode !== 'impact' || !impactResult) return set;
    for (const p of impactResult.paths) {
      for (let i = 0; i < p.steps.length - 1; i++) {
        // Impact path steps go origin -> dependent; graph edges go dependent -> origin
        set.add(`${p.steps[i + 1].nodeId}->${p.steps[i].nodeId}`);
      }
    }
    return set;
  }, [visualizationMode, impactResult]);

  const visibleNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return graph.nodes.filter((n) => {
      if (n.kind === 'root') return true;
      if (visualizationMode === 'impact' && impactHideUnaffected && impactHopMap.size > 0) {
        if (!impactHopMap.has(n.id)) return false;
      }
      if (activeCluster && n.cluster !== activeCluster) return false;
      if (activeFilter !== 'all' && n.kind === 'file' && n.classification !== activeFilter) {
        return false;
      }
      if (
        q &&
        n.kind === 'file' &&
        !n.label.toLowerCase().includes(q) &&
        !n.path.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    graph.nodes,
    searchQuery,
    activeFilter,
    activeCluster,
    visualizationMode,
    impactHideUnaffected,
    impactHopMap,
  ]);

  const visibleNodeIds = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const activeFlow = useMemo(
    () => flows.find((f) => f.id === activeFlowId) || flows[0] || null,
    [flows, activeFlowId]
  );

  const flowNodeIds = useMemo(() => {
    if (visualizationMode !== 'flow' || !activeFlow) return new Set<string>();
    return new Set(activeFlow.steps.map((s) => s.nodeId));
  }, [visualizationMode, activeFlow]);

  const flowEdgePairs = useMemo(() => {
    const set = new Set<string>();
    if (visualizationMode !== 'flow' || !activeFlow) return set;
    for (let i = 0; i < activeFlow.steps.length - 1; i++) {
      set.add(`${activeFlow.steps[i].nodeId}->${activeFlow.steps[i + 1].nodeId}`);
    }
    return set;
  }, [visualizationMode, activeFlow]);

  const effectiveSelectedId =
    visualizationMode === 'flow' && activeFlow
      ? activeFlow.steps[Math.min(flowStepIndex, activeFlow.steps.length - 1)]?.nodeId ||
      selectedNodeId
      : selectedNodeId;

  const neighborIds = useMemo(() => {
    const set = new Set<string>();
    if (!effectiveSelectedId) return set;
    for (const e of graph.edges) {
      if (e.source === effectiveSelectedId) set.add(e.target);
      if (e.target === effectiveSelectedId) set.add(e.source);
    }
    return set;
  }, [graph.edges, effectiveSelectedId]);

  const targetPos = useMemo(() => {
    if (activeCluster) {
      return layout.clusterCenters.get(activeCluster) || null;
    }
    if (effectiveSelectedId) {
      return layout.positions.get(effectiveSelectedId) || null;
    }
    return null;
  }, [activeCluster, effectiveSelectedId, layout]);

  return (
    <div className="relative w-full h-full">
      <Canvas
        camera={{ position: [0, 16, 36], fov: 50, near: 0.1, far: 300 }}
        dpr={[1, 2]}
        onPointerMissed={() => selectNode(null, false)}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      >
      <color attach="background" args={['#000000']} />
      <fog attach="fog" args={['#000000', 48, 130]} />

      <ambientLight intensity={0.6} />
      <directionalLight position={[18, 28, 16]} intensity={1.1} color="#F5F5F7" />
      <pointLight position={[0, 0, 0]} intensity={1.2} distance={48} color="#2997FF" />
      <pointLight position={[-15, 10, 15]} intensity={0.6} distance={45} color="#A77BFF" />

      <Stars radius={95} depth={55} count={180} factor={1.0} saturation={0} fade speed={0} />
      <gridHelper args={[60, 20, '#2A2A2D', '#161617']} position={[0, -9, 0]} />

        <EdgeRenderer
          edges={graph.edges}
          positions={layout.positions}
          visibleNodeIds={visibleNodeIds}
          selectedNodeId={effectiveSelectedId}
          flowEdgePairs={visualizationMode === 'impact' ? impactEdgePairs : flowEdgePairs}
          showConnections={showConnections}
          onBudgetInfo={setEdgeBudget}
        />

        <ParticleEffects
          edges={graph.edges}
          positions={layout.positions}
          selectedNodeId={effectiveSelectedId}
          flowEdgePairs={visualizationMode === 'impact' ? impactEdgePairs : flowEdgePairs}
        />

        <NodeRenderer
          nodes={visibleNodes}
          positions={layout.positions}
          selectedNodeId={effectiveSelectedId}
          hoveredNodeId={hoveredNodeId}
          neighborIds={neighborIds}
          flowNodeIds={flowNodeIds}
          isolatedNodeIds={layout.isolatedNodeIds}
          impactHopMap={impactHopMap}
          showLabels={showLabels}
          onSelect={(id) => selectNode(id, true)}
          onHover={setHoveredNode}
        />

        <CameraController
          targetPosition={targetPos}
          focusTrigger={focusRequestCounter + (activeCluster ? 1 : 0) + (visualizationMode === 'flow' ? flowStepIndex + 1 : 0)}
          resetTrigger={cameraResetCounter}
          zoomDelta={cameraZoomDelta}
        />
      </Canvas>
      {edgeBudget.hidden > 0 && showConnections && (
        <div
          role="status"
          className="hidden md:flex absolute bottom-gutter-lg left-gutter-lg pointer-events-none z-20 px-2.5 py-1 rounded-full glass-toolbar font-mono text-[10px] text-on-surface-secondary"
        >
          Showing {edgeBudget.rendered} / {edgeBudget.rendered + edgeBudget.hidden} edges ({edgeBudget.hidden} low-priority hidden)
        </div>
      )}
    </div>
  );
};
