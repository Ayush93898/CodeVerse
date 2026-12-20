import {
  AnalysisStageItem,
  AnalysisStatus,
  CodebaseGraph,
  ExecutionFlow,
  LanguageStat,
  RepositoryMetadata,
} from '@codeverse/shared';
import { ParsedFileResult } from '../../engine/parser/ast-parser.js';
import { ResolvedImportRecord } from '../../engine/graph-builder/dependency-builder.js';
import { env } from '../../config/env.js';
import { NotFoundError } from '../../utils/errors.js';

export interface AnalysisJob {
  analysisId: string;
  cacheKey: string;
  repositoryUrl: string;
  status: AnalysisStatus;
  progress: number;
  currentStage: string;
  stages: AnalysisStageItem[];
  repository: Partial<RepositoryMetadata> & { owner: string; name: string };
  metrics: {
    files: number;
    edges: number;
    languages: number;
  };
  languageBreakdown?: LanguageStat[];
  graph?: CodebaseGraph;
  parsedFiles?: Map<string, ParsedFileResult>;
  sourceFiles?: Map<string, string>;
  configFiles?: Record<string, string>;
  resolvedImportsByFile?: Map<string, ResolvedImportRecord[]>;
  flows?: ExecutionFlow[];
  readmeContent?: string;
  aiExplanationCache: Map<string, { explanation: string; references: Array<{ nodeId: string; label: string; path: string; classification: any }> }>;
  aiOverview?: string;
  error?: string;
  errorCode?: string;
  isPartial?: boolean;
  partialReason?: string;
  createdAt: number;
  expiresAt: number;
}

class AnalysisStore {
  private readonly jobs = new Map<string, AnalysisJob>();
  private cleanupTimer?: NodeJS.Timeout;

  constructor() {
    this.cleanupTimer = setInterval(() => this.pruneExpired(), 60_000);
    this.cleanupTimer.unref();
  }

  public set(job: AnalysisJob) {
    this.pruneExpired();
    if (this.jobs.size >= env.MAX_STORED_JOBS) {
      // Evict oldest job
      const oldestKey = this.jobs.keys().next().value;
      if (oldestKey) {
        this.jobs.delete(oldestKey);
      }
    }
    this.jobs.set(job.analysisId, job);
  }

  public get(analysisId: string): AnalysisJob {
    this.pruneExpired();
    const job = this.jobs.get(analysisId);
    if (!job) {
      throw new NotFoundError(
        'Analysis session not found or has expired. Please run the repository analysis again.',
        'ANALYSIS_NOT_FOUND'
      );
    }
    return job;
  }

  public findActiveByCacheKey(cacheKey: string): AnalysisJob | undefined {
    this.pruneExpired();
    const now = Date.now();
    for (const job of this.jobs.values()) {
      if (
        job.cacheKey === cacheKey &&
        job.expiresAt > now &&
        job.status !== 'failed'
      ) {
        return job;
      }
    }
    return undefined;
  }

  public pruneExpired() {
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      if (job.expiresAt <= now) {
        this.jobs.delete(id);
      }
    }
  }

  public clear() {
    this.jobs.clear();
  }
}

export const analysisStore = new AnalysisStore();
