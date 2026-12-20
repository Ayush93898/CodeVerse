import {
  CodebaseGraph,
  DEFAULT_IMPACT_RELATIONSHIPS,
  GraphEdge,
  GraphNode,
  ImpactAffectedNode,
  ImpactLevel,
  ImpactPath,
  ImpactResponse,
  RelationshipType,
} from '@codeverse/shared';
import { NotFoundError } from '../../utils/errors.js';

const MAX_AFFECTED_NODES = 150;

/**
 * Edge direction convention in CodeVerse:
 *   edge.source -> edge.target means `source` depends on / imports / calls `target`.
 * Therefore, if `target` changes, `source` is a potential dependent.
 * Impact analysis builds a reverse adjacency map (`target -> incoming edges`)
 * and runs a bounded Breadth-First Search (BFS) to find shortest-hop dependents.
 */
export function computeChangeImpact(
  graph: CodebaseGraph,
  rawNodeId: string,
  maxDepth = 3,
  relationshipTypes: RelationshipType[] = DEFAULT_IMPACT_RELATIONSHIPS
): ImpactResponse {
  const nodeId = decodeURIComponent(rawNodeId);
  const nodeById = new Map<string, GraphNode>(graph.nodes.map((n) => [n.id, n]));
  const selectedNode = nodeById.get(nodeId);

  if (!selectedNode) {
    throw new NotFoundError(`Node "${nodeId}" not found in this analysis.`, 'NODE_NOT_FOUND');
  }

  const limitations: string[] = [
    'Static analysis only: highlights potentially affected files via AST-detected relationships, not guaranteed runtime behavior.',
  ];
  if (graph.statistics.isPartial) {
    limitations.push(
      graph.statistics.partialReason ||
        'Repository analysis was partial; additional dependents may exist in unanalyzed files.'
    );
  }

  if (selectedNode.kind !== 'file') {
    limitations.push(
      `Selected node "${selectedNode.label}" is a ${selectedNode.kind}. Select an individual source file to trace transitive dependents.`
    );
    return {
      selectedNode: {
        id: selectedNode.id,
        label: selectedNode.label,
        path: selectedNode.path,
        classification: selectedNode.classification,
      },
      summary: {
        directDependents: 0,
        indirectDependents: 0,
        totalAffectedFiles: 0,
        maxDepth,
      },
      levels: [],
      paths: [],
      limitations,
    };
  }

  // Never traverse hierarchical CONTAINS edges as dependency impact
  const allowedTypes = new Set<RelationshipType>(
    relationshipTypes.filter((t) => t !== 'CONTAINS')
  );

  // Build reverse adjacency map: targetId -> edges where edge.target === targetId
  const reverseAdj = new Map<string, GraphEdge[]>();
  for (const edge of graph.edges) {
    if (!allowedTypes.has(edge.type)) continue;
    if (edge.source === edge.target) continue; // ignore self-loops
    const srcNode = nodeById.get(edge.source);
    const tgtNode = nodeById.get(edge.target);
    if (!srcNode || !tgtNode) continue; // ignore dangling edges
    if (srcNode.kind !== 'file' || tgtNode.kind !== 'file') continue;

    const list = reverseAdj.get(edge.target) || [];
    list.push(edge);
    reverseAdj.set(edge.target, list);
  }

  const visited = new Set<string>([selectedNode.id]);
  const levelMap = new Map<number, ImpactAffectedNode[]>();
  const parentTrace = new Map<
    string,
    { parentId: string; relationshipType: RelationshipType; line?: number }
  >();

  let currentFrontier: string[] = [selectedNode.id];
  let totalAffected = 0;
  let budgetReached = false;

  for (let hop = 1; hop <= maxDepth; hop++) {
    if (currentFrontier.length === 0 || budgetReached) break;
    const nextFrontier: string[] = [];
    const hopNodes: ImpactAffectedNode[] = [];

    for (const currentId of currentFrontier) {
      if (budgetReached) break;
      const incomingEdges = reverseAdj.get(currentId) || [];

      for (const edge of incomingEdges) {
        const dependentId = edge.source;
        if (visited.has(dependentId)) continue;

        const dependentNode = nodeById.get(dependentId);
        const parentNode = nodeById.get(currentId);
        if (!dependentNode || !parentNode) continue;

        visited.add(dependentId);
        nextFrontier.push(dependentId);
        parentTrace.set(dependentId, {
          parentId: currentId,
          relationshipType: edge.type,
          line: edge.evidence?.line,
        });

        hopNodes.push({
          id: dependentNode.id,
          label: dependentNode.label,
          path: dependentNode.path,
          classification: dependentNode.classification,
          hop,
          relationshipType: edge.type,
          parentNodeId: parentNode.id,
          parentPath: parentNode.path,
          sourceFile: edge.evidence?.filePath || dependentNode.path,
          sourceLine: edge.evidence?.line,
          evidenceDescription:
            edge.evidence?.description ||
            `${dependentNode.label} ${edge.type.toLowerCase()} ${parentNode.label}`,
        });

        totalAffected++;
        if (totalAffected >= MAX_AFFECTED_NODES) {
          budgetReached = true;
          break;
        }
      }
    }

    if (hopNodes.length > 0) {
      hopNodes.sort((a, b) => a.path.localeCompare(b.path));
      levelMap.set(hop, hopNodes);
    }
    currentFrontier = nextFrontier;
  }

  if (budgetReached) {
    limitations.push(
      `Result capped at ${MAX_AFFECTED_NODES} potentially affected files for performance.`
    );
  }

  const levels = Array.from(levelMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([hop, nodes]) => ({ hop, nodes }));

  // Reconstruct shortest dependency paths from selectedNode -> ... -> affectedNode
  const paths: ImpactPath[] = [];
  for (const level of levels) {
    for (const node of level.nodes) {
      const chain: ImpactPath['steps'] = [];
      let cursor: string | undefined = node.id;
      let guard = 0;

      while (cursor && guard <= maxDepth + 1) {
        guard++;
        const n = nodeById.get(cursor);
        const trace = parentTrace.get(cursor);
        if (!n) break;
        chain.unshift({
          nodeId: n.id,
          path: n.path,
          relationshipType: trace?.relationshipType,
          line: trace?.line,
        });
        cursor = trace?.parentId;
      }

      paths.push({
        targetNodeId: node.id,
        targetPath: node.path,
        hop: node.hop,
        steps: chain,
      });
    }
  }

  const directDependents = levelMap.get(1)?.length || 0;
  const indirectDependents = totalAffected - directDependents;

  return {
    selectedNode: {
      id: selectedNode.id,
      label: selectedNode.label,
      path: selectedNode.path,
      classification: selectedNode.classification,
    },
    summary: {
      directDependents,
      indirectDependents,
      totalAffectedFiles: totalAffected,
      maxDepth,
    },
    levels,
    paths,
    limitations,
  };
}
