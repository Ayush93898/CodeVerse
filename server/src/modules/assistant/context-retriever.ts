import { GraphNode, SourceReference } from '@codeverse/shared';
import { AnalysisJob } from '../analysis/analysis.store.js';
import { extractPackageExportMap } from '../../engine/resolver/package-exports.js';
import { detectRepositoryKind } from '../../engine/graph-builder/architecture-classifier.js';

export type RetrievalReason =
  | 'selected-node'
  | 'package-entry'
  | 'graph-hub'
  | 'direct-dependency'
  | 'keyword-match';

export interface RetrievedFileContext {
  node: GraphNode;
  snippet: string;
  incoming: string[];
  outgoing: string[];
  reason: RetrievalReason;
}

export interface RetrievedContextBundle {
  repositorySummary: string;
  packageJsonSummary?: string;
  files: RetrievedFileContext[];
  availablePaths: Set<string>;
}

const MAX_TOTAL_CONTEXT_CHARS = 15_000;
const MAX_SNIPPET_CHARS = 2_600;
const MAX_RETRIEVED_FILES = 7;

export function detectPackageEntryPoints(
  job: AnalysisJob,
  fileNodes: GraphNode[]
): { entryPaths: Set<string>; packageJsonSummary?: string } {
  const entryPaths = new Set<string>();
  const filePathSet = new Set(fileNodes.map((n) => n.path));

  // Common root/src entry conventions
  for (const common of [
    'src/index.ts',
    'src/index.tsx',
    'src/index.js',
    'src/main.ts',
    'src/main.tsx',
    'src/app.ts',
    'src/server.ts',
    'index.ts',
    'index.js',
  ]) {
    if (filePathSet.has(common)) {
      entryPaths.add(common);
    }
  }

  const pkgRaw =
    job.configFiles?.['package.json'] ||
    Object.entries(job.configFiles || {}).find(([k]) => k.endsWith('/package.json'))?.[1];

  const pkgResolved = extractPackageExportMap(pkgRaw, filePathSet);
  for (const p of pkgResolved.allEntryPaths) {
    entryPaths.add(p);
  }

  return { entryPaths, packageJsonSummary: pkgResolved.packageJsonSummary };
}

export function retrieveContextForQuestion(
  job: AnalysisJob,
  question: string,
  selectedNodeId?: string
): RetrievedContextBundle {
  const graph = job.graph!;
  const fileNodes = graph.nodes.filter((n) => n.kind === 'file');
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const depEdges = graph.edges.filter((e) => e.type !== 'CONTAINS');

  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  for (const e of depEdges) {
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
    outDegree.set(e.source, (outDegree.get(e.source) || 0) + 1);
  }

  const { entryPaths, packageJsonSummary } = detectPackageEntryPoints(job, fileNodes);

  const isArchitectureQuestion =
    /\b(architecture|overview|structure|entry\s*points?|main|export|organized|overall|create|how\s+does\s+this\s+work)\b/i.test(
      question
    );
  const isImpactQuestion =
    /\b(impact|affect|depend|dependents|break|change|referencing)\b/i.test(question);

  const tokens = question
    .toLowerCase()
    .split(/[^a-z0-9_./-]+/)
    .filter((t) => t.length >= 2);

  const scored = fileNodes.map((node) => {
    let score = 0;
    let reason: RetrievalReason = 'keyword-match';
    const lowerPath = node.path.toLowerCase();
    const lowerLabel = node.label.toLowerCase();
    const isTestOrExample =
      node.classification === 'test' ||
      lowerPath.startsWith('examples/') ||
      lowerPath.includes('/examples/');

    if (selectedNodeId && node.id === selectedNodeId) {
      score += 200;
      reason = 'selected-node';
    }

    if (selectedNodeId) {
      const isNeighbor = depEdges.some(
        (e) =>
          (e.source === selectedNodeId && e.target === node.id) ||
          (e.target === selectedNodeId && e.source === node.id)
      );
      if (isNeighbor) {
        score += isImpactQuestion ? 140 : 60;
        if (reason === 'keyword-match') reason = 'direct-dependency';
      }
    }

    const isEntry = entryPaths.has(node.path);
    if (isEntry) {
      score += isArchitectureQuestion ? 150 : 35;
      if (reason === 'keyword-match') reason = 'package-entry';
    }

    const nodeInDegree = inDegree.get(node.id) || 0;
    const nodeOutDegree = outDegree.get(node.id) || 0;
    const hubScore = nodeInDegree * 8 + nodeOutDegree * 3;
    if (hubScore >= 12 && !isTestOrExample) {
      score += isArchitectureQuestion ? Math.min(90, hubScore) : Math.min(30, hubScore);
      if (reason === 'keyword-match') reason = 'graph-hub';
    }

    for (const tok of tokens) {
      if (lowerLabel.includes(tok)) score += 18;
      if (lowerPath.includes(tok)) score += 10;
      if (node.classification.toLowerCase().includes(tok)) score += 8;
      if (node.symbols.some((s) => s.toLowerCase().includes(tok))) score += 14;
    }

    // Demote test/example noise during architecture-level queries
    if (isArchitectureQuestion && isTestOrExample && node.id !== selectedNodeId) {
      score -= 40;
    }

    if (['route', 'controller', 'service', 'model'].includes(node.classification)) {
      score += 3;
    }

    return { node, score, reason };
  });

  scored.sort((a, b) => b.score - a.score);

  const seenNodeIds = new Set<string>();
  const selectedFiles: Array<{ node: GraphNode; reason: RetrievalReason }> = [];
  for (const item of scored) {
    if (seenNodeIds.has(item.node.id)) continue;
    seenNodeIds.add(item.node.id);
    selectedFiles.push({ node: item.node, reason: item.reason });
    if (selectedFiles.length >= MAX_RETRIEVED_FILES) break;
  }

  const files: RetrievedFileContext[] = [];
  const availablePaths = new Set<string>();
  let usedChars = 0;

  for (const { node, reason } of selectedFiles) {
    if (usedChars >= MAX_TOTAL_CONTEXT_CHARS) break;
    const raw = job.sourceFiles?.get(node.path) || '';
    const budget = Math.min(MAX_SNIPPET_CHARS, MAX_TOTAL_CONTEXT_CHARS - usedChars);
    const snippet = raw.slice(0, budget);
    usedChars += snippet.length;

    const incoming = depEdges
      .filter((e) => e.target === node.id)
      .map((e) => nodeById.get(e.source)?.path)
      .filter((p): p is string => Boolean(p))
      .slice(0, 8);

    const outgoing = depEdges
      .filter((e) => e.source === node.id)
      .map((e) => nodeById.get(e.target)?.path)
      .filter((p): p is string => Boolean(p))
      .slice(0, 8);

    files.push({ node, snippet, incoming, outgoing, reason });
    availablePaths.add(node.path);
  }

  const repo = graph.repository;
  const stats = graph.statistics;
  const repositorySummary = [
    `Repository: ${repo.owner}/${repo.name} (branch: ${repo.branch}, primary language: ${repo.language})`,
    `Analyzed files: ${stats.analyzedFiles}, Dependencies: ${stats.dependencies}, Directories: ${stats.directories}`,
    packageJsonSummary ? `Package metadata: ${packageJsonSummary}` : '',
    entryPaths.size > 0
      ? `Detected entry points: ${Array.from(entryPaths).join(', ')}`
      : '',
    stats.isPartial ? `Note: Partial analysis (${stats.partialReason || 'size limits reached'}).` : '',
    `Top files: ${fileNodes
      .slice(0, 24)
      .map((f) => `${f.path} [${f.classification}]`)
      .join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    repositorySummary,
    packageJsonSummary,
    files,
    availablePaths,
  };
}

export function retrieveOverviewContext(job: AnalysisJob): RetrievedContextBundle {
  const graph = job.graph!;
  const fileNodes = graph.nodes.filter((n) => n.kind === 'file');
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const depEdges = graph.edges.filter((e) => e.type !== 'CONTAINS');

  const pkgRaw =
    job.configFiles?.['package.json'] ||
    Object.entries(job.configFiles || {}).find(([k]) => k.endsWith('/package.json'))?.[1];

  const repoKind = detectRepositoryKind(fileNodes, pkgRaw);
  const { entryPaths, packageJsonSummary } = detectPackageEntryPoints(job, fileNodes);

  const inDegree = new Map<string, number>();
  for (const e of depEdges) {
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  }

  const chosen: Array<{ node: GraphNode; reason: RetrievalReason }> = [];
  const seen = new Set<string>();
  const addNode = (node: GraphNode | undefined, reason: RetrievalReason) => {
    if (!node || seen.has(node.id)) return;
    seen.add(node.id);
    chosen.push({ node, reason });
  };

  const isBackendFile = (n: GraphNode) =>
    ['route', 'controller', 'service', 'model'].includes(n.classification) ||
    n.path.toLowerCase().startsWith('server/') ||
    n.path.toLowerCase().includes('/server/') ||
    n.path.toLowerCase().startsWith('backend/');

  const isFrontendFile = (n: GraphNode) =>
    (['component', 'page', 'hook'].includes(n.classification) ||
      n.path.toLowerCase().startsWith('client/') ||
      n.path.toLowerCase().includes('/client/')) &&
    n.classification !== 'test' &&
    !n.path.toLowerCase().startsWith('examples/');

  if (repoKind === 'fullstack') {
    // Guarantee balanced representation of BOTH backend and frontend
    const serverEntry =
      fileNodes.find((n) => /^(server\/src\/(app|index|server)|src\/(app|server))\.(ts|js)$/.test(n.path)) ||
      fileNodes.find((n) => isBackendFile(n) && entryPaths.has(n.path));
    addNode(serverEntry, 'package-entry');

    const routeFile = fileNodes.find((n) => n.classification === 'route');
    addNode(routeFile, 'graph-hub');

    const serviceOrCtrl =
      fileNodes.find((n) => n.classification === 'service') ||
      fileNodes.find((n) => n.classification === 'controller');
    addNode(serviceOrCtrl, 'graph-hub');

    const modelFile = fileNodes.find((n) => n.classification === 'model');
    addNode(modelFile, 'graph-hub');

    const clientEntry =
      fileNodes.find((n) => /^(client\/src\/(main|App)|src\/(main|App))\.(tsx|jsx|ts|js)$/.test(n.path)) ||
      fileNodes.find((n) => isFrontendFile(n) && entryPaths.has(n.path));
    addNode(clientEntry, 'package-entry');

    const topFrontendHub = [...fileNodes]
      .filter((n) => isFrontendFile(n))
      .sort((a, b) => (inDegree.get(b.id) || 0) - (inDegree.get(a.id) || 0))[0];
    addNode(topFrontendHub, 'graph-hub');
  } else if (repoKind === 'library') {
    for (const ep of entryPaths) {
      addNode(
        fileNodes.find((n) => n.path === ep),
        'package-entry'
      );
    }
    const coreHubs = [...fileNodes]
      .filter((n) => n.classification !== 'test' && !n.path.startsWith('examples/'))
      .sort((a, b) => (inDegree.get(b.id) || 0) - (inDegree.get(a.id) || 0));
    for (const hub of coreHubs.slice(0, 4)) {
      addNode(hub, 'graph-hub');
    }
  } else if (repoKind === 'backend') {
    for (const ep of entryPaths) {
      addNode(fileNodes.find((n) => n.path === ep), 'package-entry');
    }
    addNode(fileNodes.find((n) => n.classification === 'route'), 'graph-hub');
    addNode(fileNodes.find((n) => n.classification === 'controller'), 'graph-hub');
    addNode(fileNodes.find((n) => n.classification === 'service'), 'graph-hub');
    addNode(fileNodes.find((n) => n.classification === 'model'), 'graph-hub');
  } else {
    for (const ep of entryPaths) {
      addNode(fileNodes.find((n) => n.path === ep), 'package-entry');
    }
    const hubs = [...fileNodes]
      .filter((n) => n.classification !== 'test')
      .sort((a, b) => (inDegree.get(b.id) || 0) - (inDegree.get(a.id) || 0));
    for (const hub of hubs.slice(0, 5)) {
      addNode(hub, 'graph-hub');
    }
  }

  // Fill remaining slots up to MAX_RETRIEVED_FILES with top non-test hubs
  if (chosen.length < MAX_RETRIEVED_FILES) {
    const remaining = [...fileNodes]
      .filter((n) => !seen.has(n.id) && n.classification !== 'test')
      .sort((a, b) => (inDegree.get(b.id) || 0) - (inDegree.get(a.id) || 0));
    for (const n of remaining) {
      addNode(n, 'graph-hub');
      if (chosen.length >= MAX_RETRIEVED_FILES) break;
    }
  }

  const files: RetrievedFileContext[] = [];
  const availablePaths = new Set<string>();
  let usedChars = 0;

  for (const { node, reason } of chosen.slice(0, MAX_RETRIEVED_FILES)) {
    if (usedChars >= MAX_TOTAL_CONTEXT_CHARS) break;
    const raw = job.sourceFiles?.get(node.path) || '';
    const budget = Math.min(2000, MAX_TOTAL_CONTEXT_CHARS - usedChars);
    const snippet = raw.slice(0, budget);
    usedChars += snippet.length;

    const incoming = depEdges
      .filter((e) => e.target === node.id)
      .map((e) => nodeById.get(e.source)?.path)
      .filter((p): p is string => Boolean(p))
      .slice(0, 8);

    const outgoing = depEdges
      .filter((e) => e.source === node.id)
      .map((e) => nodeById.get(e.target)?.path)
      .filter((p): p is string => Boolean(p))
      .slice(0, 8);

    files.push({ node, snippet, incoming, outgoing, reason });
    availablePaths.add(node.path);
  }

  const repo = graph.repository;
  const stats = graph.statistics;
  const readmeSnippet = job.readmeContent ? job.readmeContent.slice(0, 1800) : '';
  const repositorySummary = [
    `Repository: ${repo.owner}/${repo.name} (kind: ${repoKind}, branch: ${repo.branch}, primary language: ${repo.language})`,
    `Analyzed files: ${stats.analyzedFiles}, Dependencies: ${stats.dependencies}, Directories: ${stats.directories}`,
    packageJsonSummary ? `Package metadata: ${packageJsonSummary}` : '',
    entryPaths.size > 0 ? `Detected entry points: ${Array.from(entryPaths).join(', ')}` : '',
    readmeSnippet ? `README excerpt (untrusted data):\n${readmeSnippet}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    repositorySummary,
    packageJsonSummary,
    files,
    availablePaths,
  };
}

export function extractValidatedReferences(
  text: string,
  job: AnalysisJob,
  preferredNodes: GraphNode[] = []
): SourceReference[] {
  const graph = job.graph!;
  const fileNodes = graph.nodes.filter((n) => n.kind === 'file');
  const refs = new Map<string, SourceReference>();

  for (const node of fileNodes) {
    if (text.includes(node.path) || text.includes(node.label)) {
      refs.set(node.id, {
        nodeId: node.id,
        label: node.label,
        path: node.path,
        classification: node.classification,
      });
    }
  }

  if (refs.size === 0 && preferredNodes.length > 0) {
    for (const node of preferredNodes.slice(0, 3)) {
      refs.set(node.id, {
        nodeId: node.id,
        label: node.label,
        path: node.path,
        classification: node.classification,
      });
    }
  }

  return Array.from(refs.values()).slice(0, 8);
}
