import { CodebaseGraph, CodebaseGraphSchema } from '@codeverse/shared';
import { AppError } from '../../utils/errors.js';

export function validateCodebaseGraph(graph: CodebaseGraph): CodebaseGraph {
  const parsed = CodebaseGraphSchema.parse(graph);

  const nodeIds = new Set<string>();
  for (const node of parsed.nodes) {
    if (nodeIds.has(node.id)) {
      throw new AppError(`Duplicate graph node ID: ${node.id}`, 500, 'GRAPH_VALIDATION_ERROR');
    }
    nodeIds.add(node.id);
  }

  for (const edge of parsed.edges) {
    if (!nodeIds.has(edge.source)) {
      throw new AppError(
        `Dangling edge source "${edge.source}" in edge "${edge.id}"`,
        500,
        'GRAPH_VALIDATION_ERROR'
      );
    }
    if (!nodeIds.has(edge.target)) {
      throw new AppError(
        `Dangling edge target "${edge.target}" in edge "${edge.id}"`,
        500,
        'GRAPH_VALIDATION_ERROR'
      );
    }
  }

  return parsed;
}
