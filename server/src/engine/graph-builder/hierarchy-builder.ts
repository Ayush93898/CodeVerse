import { GraphEdge, GraphNode, NodeClassification, RepositoryMetadata } from '@codeverse/shared';
import { ParsedFileResult } from '../parser/ast-parser.js';
import {
  detectRepositoryKind,
  inferClusterForRepo,
} from './architecture-classifier.js';

export function inferCluster(classification: NodeClassification, filePath: string): string {
  return inferClusterForRepo('fullstack', classification, filePath);
}

export interface HierarchyBuildResult {
  rootId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  directoryCount: number;
  clusterCounts: Record<string, number>;
}

export function buildHierarchy(
  repository: RepositoryMetadata,
  parsedFiles: ParsedFileResult[],
  packageJsonRaw?: string
): HierarchyBuildResult {
  const repoKind = detectRepositoryKind(parsedFiles, packageJsonRaw);
  const rootId = 'root';
  const nodes: GraphNode[] = [
    {
      id: rootId,
      label: repository.name,
      path: `${repository.owner}/${repository.name}`,
      kind: 'root',
      fileType: 'repo',
      classification: 'root',
      importsCount: 0,
      exportsCount: 0,
      loc: parsedFiles.reduce((acc, f) => acc + f.loc, 0),
      symbols: [],
      description: repository.description || `Root repository for ${repository.owner}/${repository.name}`,
      cluster: 'root',
    },
  ];

  const edges: GraphEdge[] = [];
  const dirSet = new Set<string>();
  const clusterCounts: Record<string, number> = {
    frontend: 0,
    backend: 0,
    database: 0,
    utilities: 0,
  };

  for (const file of parsedFiles) {
    const parts = file.path.split('/');
    let parentId = rootId;

    for (let i = 0; i < parts.length - 1; i++) {
      const dirPath = parts.slice(0, i + 1).join('/');
      const dirId = `dir:${dirPath}`;
      if (!dirSet.has(dirId)) {
        dirSet.add(dirId);
        nodes.push({
          id: dirId,
          label: parts[i],
          path: dirPath,
          kind: 'directory',
          fileType: 'directory',
          classification: 'directory',
          importsCount: 0,
          exportsCount: 0,
          loc: 0,
          symbols: [],
          cluster: inferClusterForRepo(repoKind, 'directory', dirPath),
        });
        edges.push({
          id: `contains:${parentId}->${dirId}`,
          source: parentId,
          target: dirId,
          type: 'CONTAINS',
          confidence: 'high',
        });
      }
      parentId = dirId;
    }

    const cluster = inferClusterForRepo(repoKind, file.classification, file.path);
    clusterCounts[cluster] = (clusterCounts[cluster] || 0) + 1;

    const fileId = `file:${file.path}`;
    nodes.push({
      id: fileId,
      label: file.fileName,
      path: file.path,
      kind: 'file',
      fileType: file.fileType,
      classification: file.classification,
      importsCount: file.imports.length,
      exportsCount: file.exports.length,
      loc: file.loc,
      symbols: file.symbols,
      cluster,
    });

    edges.push({
      id: `contains:${parentId}->${fileId}`,
      source: parentId,
      target: fileId,
      type: 'CONTAINS',
      confidence: 'high',
    });
  }

  return {
    rootId,
    nodes,
    edges,
    directoryCount: dirSet.size,
    clusterCounts,
  };
}
