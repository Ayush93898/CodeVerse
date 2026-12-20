import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { GraphEdge } from '@codeverse/shared';
import { Vec3 } from './layoutEngine';

export const MAX_BACKGROUND_EDGES = 260;

export interface BudgetedEdgesResult {
  selected: GraphEdge[];
  hiddenCount: number;
}

export function getEdgePriority(
  edge: GraphEdge,
  selectedNodeId: string | null,
  flowEdgePairs: Set<string>
): number {
  const pairKey = `${edge.source}->${edge.target}`;
  if (selectedNodeId && (edge.source === selectedNodeId || edge.target === selectedNodeId)) {
    return 1; // Highest priority: selected node relationships
  }
  if (flowEdgePairs.has(pairKey)) {
    return 2; // Active flow / change impact paths
  }
  if (
    edge.type === 'IMPORTS' ||
    edge.type === 'RE_EXPORTS' ||
    edge.type === 'DYNAMIC_IMPORTS' ||
    edge.type === 'REQUIRES' ||
    edge.type === 'ROUTE_USES'
  ) {
    return 3; // High-value dependency edges
  }
  if (edge.type === 'CALLS') {
    return 4; // Call edges
  }
  return 5; // CONTAINS hierarchy edges
}

export function prioritizeAndBudgetEdges(
  edges: GraphEdge[],
  visibleNodeIds: Set<string>,
  selectedNodeId: string | null,
  flowEdgePairs: Set<string>,
  maxBackgroundEdges: number = MAX_BACKGROUND_EDGES
): BudgetedEdgesResult {
  const eligible = edges.filter(
    (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
  );

  const sorted = [...eligible].sort((a, b) => {
    const pa = getEdgePriority(a, selectedNodeId, flowEdgePairs);
    const pb = getEdgePriority(b, selectedNodeId, flowEdgePairs);
    if (pa !== pb) return pa - pb;
    return a.id.localeCompare(b.id);
  });

  const selected: GraphEdge[] = [];
  let bgCount = 0;

  for (const edge of sorted) {
    const priority = getEdgePriority(edge, selectedNodeId, flowEdgePairs);
    if (priority <= 2) {
      selected.push(edge);
    } else if (bgCount < maxBackgroundEdges) {
      selected.push(edge);
      bgCount++;
    }
  }

  return {
    selected,
    hiddenCount: Math.max(0, eligible.length - selected.length),
  };
}

interface EdgeRendererProps {
  edges: GraphEdge[];
  positions: Map<string, Vec3>;
  visibleNodeIds: Set<string>;
  selectedNodeId: string | null;
  flowEdgePairs: Set<string>;
  showConnections: boolean;
  onBudgetInfo?: (info: { rendered: number; hidden: number }) => void;
}

export const EdgeRenderer: React.FC<EdgeRendererProps> = ({
  edges,
  positions,
  visibleNodeIds,
  selectedNodeId,
  flowEdgePairs,
  showConnections,
  onBudgetInfo,
}) => {
  const { renderedEdges, hiddenCount } = useMemo(() => {
    if (!showConnections) {
      return { renderedEdges: [], hiddenCount: 0 };
    }

    const budgeted = prioritizeAndBudgetEdges(
      edges,
      visibleNodeIds,
      selectedNodeId,
      flowEdgePairs,
      MAX_BACKGROUND_EDGES
    );

    const result: Array<{
      id: string;
      points: [Vec3, Vec3];
      color: string;
      lineWidth: number;
      opacity: number;
    }> = [];

    for (const edge of budgeted.selected) {
      const p1 = positions.get(edge.source);
      const p2 = positions.get(edge.target);
      if (!p1 || !p2) continue;

      const pairKey = `${edge.source}->${edge.target}`;
      const isFlowEdge = flowEdgePairs.has(pairKey);
      const isRelated =
        Boolean(selectedNodeId) &&
        (edge.source === selectedNodeId || edge.target === selectedNodeId);

      const color = isFlowEdge
        ? '#4CD7F6'
        : isRelated
        ? '#8B5CF6'
        : edge.type === 'CONTAINS'
        ? '#2F3A54'
        : '#4A5678';

      const lineWidth = isFlowEdge ? 2.4 : isRelated ? 1.8 : edge.type === 'CONTAINS' ? 0.7 : 1.0;
      const opacity = isFlowEdge
        ? 0.96
        : isRelated
        ? 0.9
        : selectedNodeId
        ? edge.type === 'CONTAINS'
          ? 0.18
          : 0.28
        : edge.type === 'CONTAINS'
        ? 0.34
        : 0.62;

      result.push({
        id: edge.id,
        points: [p1, p2],
        color,
        lineWidth,
        opacity,
      });
    }

    return { renderedEdges: result, hiddenCount: budgeted.hiddenCount };
  }, [edges, positions, visibleNodeIds, selectedNodeId, flowEdgePairs, showConnections]);

  React.useEffect(() => {
    onBudgetInfo?.({ rendered: renderedEdges.length, hidden: hiddenCount });
  }, [renderedEdges.length, hiddenCount, onBudgetInfo]);

  if (!showConnections) return null;

  return (
    <group>
      {renderedEdges.map((e) => (
        <Line
          key={e.id}
          points={e.points}
          color={e.color}
          lineWidth={e.lineWidth}
          transparent
          opacity={e.opacity}
        />
      ))}
    </group>
  );
};
