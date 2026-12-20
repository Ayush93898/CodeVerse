import crypto from 'crypto';
import {
  AnalysisJobStatusResponse,
  AnalysisStageItem,
  CodebaseGraph,
  FileDetailsResponse,
  FlowsResponse,
  LanguageStat,
} from '@codeverse/shared';
import { env } from '../../config/env.js';
import { parseGitHubUrl } from '../../engine/scanner/file-filter.js';
import { scanGitHubRepository, ScanResult } from '../../engine/scanner/github-scanner.js';
import { parseSourceFile, ParsedFileResult } from '../../engine/parser/ast-parser.js';
import { ModuleResolver } from '../../engine/resolver/module-resolver.js';
import { buildHierarchy } from '../../engine/graph-builder/hierarchy-builder.js';
import { buildDependencies } from '../../engine/graph-builder/dependency-builder.js';
import { validateCodebaseGraph } from '../../engine/graph-builder/graph-validator.js';
import {
  DEMO_CONFIG_FILES,
  DEMO_FILES,
  DEMO_README,
  DEMO_REPOSITORY_META,
} from '../../engine/demo-fixture.js';
import { AppError, NotFoundError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { analysisQueue } from './analysis.queue.js';
import { AnalysisJob, analysisStore } from './analysis.store.js';
import { buildExecutionFlows } from '../graph/graph.builder.js';

function createInitialStages(): AnalysisStageItem[] {
  return [
    { id: '01', label: '01 — Fetching repository metadata', status: 'queued' },
    { id: '02', label: '02 — Scanning file structure', status: 'queued' },
    { id: '03', label: '03 — Parsing source code', status: 'queued' },
    { id: '04', label: '04 — Resolving dependencies', status: 'queued' },
    { id: '05', label: '05 — Building architecture graph', status: 'queued' },
    { id: '06', label: '06 — Finalizing Code Universe', status: 'queued' },
  ];
}

function setStageState(
  job: AnalysisJob,
  stageId: string,
  status: 'queued' | 'in_progress' | 'done' | 'failed',
  detail?: string
) {
  const stage = job.stages.find((s) => s.id === stageId);
  if (stage) {
    stage.status = status;
    if (detail !== undefined) stage.detail = detail;
  }
}

function computeLanguageBreakdown(parsedFiles: ParsedFileResult[]): LanguageStat[] {
  const counts = new Map<string, number>();
  for (const file of parsedFiles) {
    const label =
      file.fileType === 'ts'
        ? 'TypeScript'
        : file.fileType === 'tsx'
        ? 'TSX'
        : file.fileType === 'jsx'
        ? 'JSX'
        : 'JavaScript';
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const total = parsedFiles.length || 1;
  return Array.from(counts.entries())
    .map(([name, count]) => ({
      name,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

export function processScanIntoJob(job: AnalysisJob, scan: ScanResult) {
  job.repository = scan.repository;
  job.readmeContent = scan.readmeContent;
  job.isPartial = scan.isPartial;
  job.partialReason = scan.partialReason;

  // Stage 03: Parsing source code
  job.currentStage = '03 — Parsing source code';
  job.progress = 48;
  setStageState(job, '03', 'in_progress');

  const parsedList: ParsedFileResult[] = [];
  const parsedMap = new Map<string, ParsedFileResult>();
  const sourceMap = new Map<string, string>();

  for (const file of scan.files) {
    const parsed = parseSourceFile(file.path, file.content);
    parsedList.push(parsed);
    parsedMap.set(file.path, parsed);
    sourceMap.set(file.path, file.content);
  }

  const languageBreakdown = computeLanguageBreakdown(parsedList);
  job.languageBreakdown = languageBreakdown;
  job.metrics.files = parsedList.length;
  job.metrics.languages = languageBreakdown.length;
  setStageState(job, '03', 'done', 'AST ready');

  // Stage 04: Resolving dependencies
  job.currentStage = '04 — Resolving dependencies';
  job.progress = 68;
  setStageState(job, '04', 'in_progress');

  const tsconfigEntry = Object.entries(scan.configFiles).find(([p]) =>
    p.endsWith('tsconfig.json')
  );
  const packageJsonEntry =
    scan.configFiles['package.json'] !== undefined
      ? (['package.json', scan.configFiles['package.json']] as const)
      : Object.entries(scan.configFiles).find(([p]) => p.endsWith('package.json'));

  const resolver = new ModuleResolver(
    parsedList.map((f) => f.path),
    tsconfigEntry?.[1],
    packageJsonEntry?.[1]
  );
  const depResult = buildDependencies(parsedList, resolver);
  job.metrics.edges = depResult.edges.length;
  setStageState(job, '04', 'done', `${depResult.edges.length} edges`);

  // Stage 05: Building architecture graph
  job.currentStage = '05 — Building architecture graph';
  job.progress = 85;
  setStageState(job, '05', 'in_progress');

  const hierarchy = buildHierarchy(scan.repository, parsedList, packageJsonEntry?.[1]);
  const rawGraph: CodebaseGraph = {
    repository: scan.repository,
    nodes: hierarchy.nodes,
    edges: [...hierarchy.edges, ...depResult.edges],
    statistics: {
      totalFiles: scan.totalTreeFiles,
      analyzedFiles: parsedList.length,
      skippedFiles: scan.skippedFiles,
      directories: hierarchy.directoryCount,
      dependencies: depResult.edges.length,
      detectedLanguages: languageBreakdown.map((l) => l.name),
      languageBreakdown,
      clusterCounts: hierarchy.clusterCounts,
      isPartial: scan.isPartial,
      partialReason: scan.partialReason,
    },
  };

  const validatedGraph = validateCodebaseGraph(rawGraph);
  job.graph = validatedGraph;
  job.parsedFiles = parsedMap;
  job.sourceFiles = sourceMap;
  job.configFiles = scan.configFiles;
  job.resolvedImportsByFile = depResult.resolvedImportsByFile;
  setStageState(job, '05', 'done', `${validatedGraph.nodes.length} nodes`);

  // Stage 06: Finalizing execution flows & universe
  job.currentStage = '06 — Finalizing Code Universe';
  job.progress = 95;
  setStageState(job, '06', 'in_progress');

  job.flows = buildExecutionFlows(validatedGraph, parsedMap);
  setStageState(job, '06', 'done', 'Ready');

  job.progress = 100;
  job.status = scan.isPartial ? 'partial' : 'completed';
  job.currentStage = scan.isPartial ? 'Partial analysis complete' : 'Analysis complete';
}

export async function startRepositoryAnalysis(repositoryUrl: string): Promise<{
  analysisId: string;
  status: AnalysisJob['status'];
}> {
  const { owner, repo } = parseGitHubUrl(repositoryUrl);
  const cacheKey = `${owner.toLowerCase()}/${repo.toLowerCase()}`;

  const existing = analysisStore.findActiveByCacheKey(cacheKey);
  if (existing) {
    return {
      analysisId: existing.analysisId,
      status: existing.status,
    };
  }

  const now = Date.now();
  const analysisId = crypto.randomUUID();
  const job: AnalysisJob = {
    analysisId,
    cacheKey,
    repositoryUrl,
    status: 'queued',
    progress: 5,
    currentStage: '01 — Fetching repository metadata',
    stages: createInitialStages(),
    repository: { owner, name: repo },
    metrics: { files: 0, edges: 0, languages: 0 },
    aiExplanationCache: new Map(),
    createdAt: now,
    expiresAt: now + env.ANALYSIS_TTL_MS,
  };

  analysisStore.set(job);

  // Run analysis asynchronously in bounded queue
  void analysisQueue(async () => {
    try {
      job.status = 'processing';
      setStageState(job, '01', 'in_progress');

      const scan = await scanGitHubRepository(owner, repo, (stage, info) => {
        if (stage === 'metadata') {
          job.progress = 12;
          job.currentStage = '01 — Fetching repository metadata';
        } else if (stage === 'tree') {
          setStageState(job, '01', 'done', 'Done');
          setStageState(job, '02', 'in_progress');
          job.progress = 25;
          job.currentStage = '02 — Scanning file structure';
        } else if (stage === 'download') {
          const total = Number(info?.totalToDownload || 0);
          setStageState(job, '02', 'done', `${total} files`);
          job.metrics.files = total;
          job.progress = 38;
        }
      });

      processScanIntoJob(job, scan);
      logger.info('Repository analysis completed', {
        analysisId: job.analysisId,
        repo: `${owner}/${repo}`,
        files: job.metrics.files,
        edges: job.metrics.edges,
      });
    } catch (err) {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : 'Repository analysis failed.';
      job.errorCode = err instanceof AppError ? err.code : 'ANALYSIS_FAILED';
      const activeStage = job.stages.find((s) => s.status === 'in_progress');
      if (activeStage) {
        activeStage.status = 'failed';
      }
      logger.warn('Repository analysis failed', {
        analysisId: job.analysisId,
        repo: `${owner}/${repo}`,
        errorCode: job.errorCode,
      });
    }
  });

  return {
    analysisId: job.analysisId,
    status: job.status,
  };
}

export function startDemoAnalysis(): {
  analysisId: string;
  status: AnalysisJob['status'];
} {
  const existing = analysisStore.findActiveByCacheKey('demo:orbit-labs/commerce-platform');
  if (existing) {
    return {
      analysisId: existing.analysisId,
      status: existing.status,
    };
  }

  const now = Date.now();
  const analysisId = `demo-${crypto.randomUUID().slice(0, 8)}`;
  const job: AnalysisJob = {
    analysisId,
    cacheKey: 'demo:orbit-labs/commerce-platform',
    repositoryUrl: 'https://github.com/orbit-labs/commerce-platform',
    status: 'processing',
    progress: 10,
    currentStage: '01 — Fetching repository metadata',
    stages: createInitialStages(),
    repository: DEMO_REPOSITORY_META,
    metrics: { files: DEMO_FILES.length, edges: 0, languages: 0 },
    aiExplanationCache: new Map(),
    createdAt: now,
    expiresAt: now + env.ANALYSIS_TTL_MS,
  };

  setStageState(job, '01', 'done', 'Sample fixture');
  setStageState(job, '02', 'done', `${DEMO_FILES.length} files`);

  processScanIntoJob(job, {
    repository: DEMO_REPOSITORY_META,
    files: DEMO_FILES,
    configFiles: DEMO_CONFIG_FILES,
    readmeContent: DEMO_README,
    totalTreeFiles: DEMO_FILES.length,
    skippedFiles: 0,
    isPartial: false,
  });

  analysisStore.set(job);

  return {
    analysisId: job.analysisId,
    status: job.status,
  };
}

export function getAnalysisStatus(analysisId: string): AnalysisJobStatusResponse {
  const job = analysisStore.get(analysisId);
  return {
    analysisId: job.analysisId,
    status: job.status,
    progress: job.progress,
    currentStage: job.currentStage,
    stages: job.stages,
    repository: job.repository,
    metrics: job.metrics,
    languageBreakdown: job.languageBreakdown,
    error: job.error,
    errorCode: job.errorCode,
    isPartial: job.isPartial,
    partialReason: job.partialReason,
    createdAt: new Date(job.createdAt).toISOString(),
    expiresAt: new Date(job.expiresAt).toISOString(),
  };
}

export function getAnalysisGraph(analysisId: string): CodebaseGraph {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    throw new AppError(
      'Graph is not ready yet. Analysis is still in progress.',
      409,
      'ANALYSIS_NOT_READY'
    );
  }
  return job.graph;
}

export function getFileDetails(analysisId: string, rawNodeId: string): FileDetailsResponse {
  const job = analysisStore.get(analysisId);
  if (!job.graph || !job.parsedFiles || !job.sourceFiles || !job.resolvedImportsByFile) {
    throw new AppError('Analysis data is not ready yet.', 409, 'ANALYSIS_NOT_READY');
  }

  const nodeId = decodeURIComponent(rawNodeId);
  const node = job.graph.nodes.find((n) => n.id === nodeId);
  if (!node) {
    throw new NotFoundError(`Node "${nodeId}" not found in analysis.`, 'NODE_NOT_FOUND');
  }

  const nodeMap = new Map(job.graph.nodes.map((n) => [n.id, n]));
  const parsed = job.parsedFiles.get(node.path);
  const rawSource = job.sourceFiles.get(node.path);

  const MAX_SOURCE_PREVIEW_CHARS = 24_000;
  const sourceTruncated = Boolean(rawSource && rawSource.length > MAX_SOURCE_PREVIEW_CHARS);
  const sourceCode = rawSource
    ? rawSource.slice(0, MAX_SOURCE_PREVIEW_CHARS)
    : undefined;

  const depEdges = job.graph.edges.filter((e) => e.type !== 'CONTAINS');

  const incomingDependencies = depEdges
    .filter((e) => e.target === node.id)
    .map((e) => {
      const src = nodeMap.get(e.source);
      if (!src) return null;
      return {
        nodeId: src.id,
        label: src.label,
        path: src.path,
        classification: src.classification,
        type: e.type,
        line: e.evidence?.line ?? 1,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const outgoingDependencies = depEdges
    .filter((e) => e.source === node.id)
    .map((e) => {
      const tgt = nodeMap.get(e.target);
      if (!tgt) return null;
      return {
        nodeId: tgt.id,
        label: tgt.label,
        path: tgt.path,
        classification: tgt.classification,
        type: e.type,
        line: e.evidence?.line ?? 1,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    node,
    sourceCode,
    sourceTruncated,
    imports: job.resolvedImportsByFile.get(node.path) || [],
    exports: parsed?.exports || [],
    incomingDependencies,
    outgoingDependencies,
  };
}

export function getAnalysisFlows(analysisId: string): FlowsResponse {
  const job = analysisStore.get(analysisId);
  if (!job.graph) {
    throw new AppError('Analysis data is not ready yet.', 409, 'ANALYSIS_NOT_READY');
  }
  return {
    analysisId: job.analysisId,
    label: 'Static analysis · inferred flow',
    flows: job.flows || [],
  };
}
