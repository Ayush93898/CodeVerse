import {
  CodebaseGraph,
  ExecutionFlow,
  FlowStep,
  GraphEdge,
  GraphNode,
} from '@codeverse/shared';
import { ParsedFileResult } from '../../engine/parser/ast-parser.js';

const PREFERRED_EDGE_TYPES = new Set([
  'ROUTE_USES',
  'CALLS',
  'IMPORTS',
  'DYNAMIC_IMPORTS',
  'REQUIRES',
]);

export function buildExecutionFlows(
  graph: CodebaseGraph,
  parsedFiles: Map<string, ParsedFileResult>
): ExecutionFlow[] {
  const nodeMap = new Map<string, GraphNode>(graph.nodes.map((n) => [n.id, n]));
  const outgoingMap = new Map<string, GraphEdge[]>();

  for (const edge of graph.edges) {
    if (!PREFERRED_EDGE_TYPES.has(edge.type)) continue;
    const list = outgoingMap.get(edge.source) || [];
    list.push(edge);
    outgoingMap.set(edge.source, list);
  }

  // Sort outgoing edges by confidence & architectural priority
  const edgePriority = (e: GraphEdge) => {
    if (e.type === 'ROUTE_USES') return 0;
    if (e.type === 'CALLS') return 1;
    if (e.type === 'IMPORTS') return 2;
    return 3;
  };

  for (const list of outgoingMap.values()) {
    list.sort((a, b) => edgePriority(a) - edgePriority(b));
  }

  const flows: ExecutionFlow[] = [];

  // Strategy 1: Start from route files that have statically extracted routes or ROUTE_USES edges
  const routeNodes = graph.nodes.filter(
    (n) => n.kind === 'file' && n.classification === 'route'
  );

  for (const routeNode of routeNodes) {
    const parsed = parsedFiles.get(routeNode.path);
    const firstRoute = parsed?.routes[0];
    const chain = traceDirectedChain(routeNode.id, outgoingMap, nodeMap, 6);

    if (chain.length >= 2) {
      const routeBadge = firstRoute
        ? `${firstRoute.method} ${firstRoute.routePath}`
        : routeNode.label;
      flows.push({
        id: `flow:${routeNode.id}`,
        title: `${routeNode.label} request chain`,
        routeBadge,
        confidence: chain.some((s) => s.edgeType === 'ROUTE_USES') ? 'high' : 'medium',
        steps: chain,
      });
    }
  }

  // Strategy 2: Start from component/page nodes if we have fewer than 3 flows
  if (flows.length < 3) {
    const entryNodes = graph.nodes.filter(
      (n) =>
        n.kind === 'file' &&
        (n.classification === 'component' ||
          n.classification === 'page' ||
          n.classification === 'controller')
    );

    for (const entry of entryNodes) {
      if (flows.length >= 5) break;
      const chain = traceDirectedChain(entry.id, outgoingMap, nodeMap, 5);
      if (chain.length >= 2) {
        flows.push({
          id: `flow:${entry.id}`,
          title: `${entry.label} dependency flow`,
          confidence: 'medium',
          steps: chain,
        });
      }
    }
  }

  return flows.slice(0, 5);
}

function traceDirectedChain(
  startNodeId: string,
  outgoingMap: Map<string, GraphEdge[]>,
  nodeMap: Map<string, GraphNode>,
  maxDepth: number
): FlowStep[] {
  const startNode = nodeMap.get(startNodeId);
  if (!startNode) return [];

  const visited = new Set<string>([startNodeId]);
  const steps: FlowStep[] = [
    {
      stepIndex: 0,
      nodeId: startNode.id,
      label: startNode.label,
      path: startNode.path,
      classification: startNode.classification,
      description: `Entry point at ${startNode.path} (${startNode.classification}).`,
    },
  ];

  let currentId = startNodeId;
  for (let depth = 1; depth < maxDepth; depth++) {
    const edges = outgoingMap.get(currentId) || [];
    const nextEdge = edges.find((e) => !visited.has(e.target));
    if (!nextEdge) break;

    const targetNode = nodeMap.get(nextEdge.target);
    if (!targetNode || targetNode.kind !== 'file') break;

    visited.add(targetNode.id);
    steps.push({
      stepIndex: depth,
      nodeId: targetNode.id,
      label: targetNode.label,
      path: targetNode.path,
      classification: targetNode.classification,
      edgeType: nextEdge.type,
      line: nextEdge.evidence?.line,
      description: nextEdge.evidence?.description
        ? `${nextEdge.evidence.description} → ${targetNode.path}`
        : `${nextEdge.type} ${targetNode.path}`,
    });
    currentId = targetNode.id;
  }

  return steps;
}
