import { CodebaseGraph, GraphNode } from '@codeverse/shared';

export type Vec3 = [number, number, number];

export interface LayoutResult {
  positions: Map<string, Vec3>;
  clusterCenters: Map<string, Vec3>;
  isolatedNodeIds: Set<string>;
}

const CLUSTER_ANGLES: Record<string, { angle: number; y: number; radius: number }> = {
  frontend: { angle: Math.PI * 0.75, y: 2.5, radius: 15 },
  backend: { angle: Math.PI * 0.15, y: -1.5, radius: 15 },
  database: { angle: -Math.PI * 0.45, y: 3.0, radius: 14 },
  utilities: { angle: -Math.PI * 0.9, y: -2.8, radius: 14 },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function computeDeterministicLayout(graph: CodebaseGraph): LayoutResult {
  const positions = new Map<string, Vec3>();
  const clusterCenters = new Map<string, Vec3>();
  const isolatedNodeIds = new Set<string>();

  for (const [name, cfg] of Object.entries(CLUSTER_ANGLES)) {
    clusterCenters.set(name, [
      Math.cos(cfg.angle) * cfg.radius,
      cfg.y,
      Math.sin(cfg.angle) * cfg.radius,
    ]);
  }

  // Determine which file nodes have at least one non-CONTAINS dependency edge
  const depConnectedIds = new Set<string>();
  for (const edge of graph.edges) {
    if (edge.type === 'CONTAINS') continue;
    depConnectedIds.add(edge.source);
    depConnectedIds.add(edge.target);
  }

  const root = graph.nodes.find((n) => n.kind === 'root');
  if (root) {
    positions.set(root.id, [0, 0, 0]);
  }

  // Group connected files by cluster; collect legitimately isolated files separately
  const filesByCluster = new Map<string, GraphNode[]>();
  const isolatedFiles: GraphNode[] = [];
  const dirs: GraphNode[] = [];

  for (const node of graph.nodes) {
    if (node.kind === 'directory') {
      dirs.push(node);
    } else if (node.kind === 'file') {
      if (!depConnectedIds.has(node.id)) {
        isolatedNodeIds.add(node.id);
        isolatedFiles.push(node);
        continue;
      }
      const c = node.cluster || 'utilities';
      const list = filesByCluster.get(c) || [];
      list.push(node);
      filesByCluster.set(c, list);
    }
  }

  // Position directories on inner ring of their cluster
  dirs.forEach((dir, idx) => {
    const center = clusterCenters.get(dir.cluster || 'utilities') || [0, 0, 0];
    const h = hashString(dir.path);
    const angle = ((idx * 2.39996) + (h % 100) * 0.01) % (Math.PI * 2);
    const r = 3.2 + (idx % 3) * 1.1;
    positions.set(dir.id, [
      center[0] + Math.cos(angle) * r,
      center[1] + ((idx % 5) - 2) * 0.9,
      center[2] + Math.sin(angle) * r,
    ]);
  });

  // Position connected files in Fibonacci sphere around their cluster center
  for (const [cluster, files] of filesByCluster.entries()) {
    const center = clusterCenters.get(cluster) || [0, 0, 0];
    const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
    const count = sorted.length;

    sorted.forEach((file, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / Math.max(count, 1));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const shellRadius = 4.2 + Math.min(8.5, Math.sqrt(count) * 1.35) + (i % 3) * 0.7;

      positions.set(file.id, [
        center[0] + shellRadius * Math.sin(phi) * Math.cos(theta),
        center[1] + shellRadius * Math.cos(phi) * 0.75,
        center[2] + shellRadius * Math.sin(phi) * Math.sin(theta),
      ]);
    });
  }

  // Position genuinely isolated / config files on a dedicated peripheral arc
  if (isolatedFiles.length > 0) {
    const isolatedCenter: Vec3 = [0, -6.5, 21];
    clusterCenters.set('isolated', isolatedCenter);
    const sortedIso = [...isolatedFiles].sort((a, b) => a.path.localeCompare(b.path));
    const arcRadius = Math.max(4, sortedIso.length * 1.1);
    sortedIso.forEach((file, idx) => {
      const spread = sortedIso.length === 1 ? 0 : (idx / (sortedIso.length - 1) - 0.5) * Math.PI * 0.7;
      positions.set(file.id, [
        isolatedCenter[0] + Math.sin(spread) * arcRadius,
        isolatedCenter[1],
        isolatedCenter[2] + (Math.cos(spread) - 1) * arcRadius * 0.5,
      ]);
    });
  }

  return { positions, clusterCenters, isolatedNodeIds };
}
