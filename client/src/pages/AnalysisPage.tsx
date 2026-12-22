import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Box,
  CheckCircle2,
  Circle,
  GitBranch,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { AnalysisJobStatusResponse, CodebaseGraph } from '@codeverse/shared';
import { CodeVerseLogo, GitHubIcon } from '../components/common/CodeVerseLogo';
import { ScanSphereCanvas } from '../components/analysis/ScanSphereCanvas';
import { api, ApiClientError } from '../services/api';

export const AnalysisPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [statusData, setStatusData] = useState<AnalysisJobStatusResponse | null>(null);
  const [graphPreview, setGraphPreview] = useState<CodebaseGraph | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!statusData && !fetchError) setServerWaking(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [statusData, fetchError]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let cancelled = false;

    async function poll() {
      if (!id || cancelled) return;
      try {
        const res = await api.getAnalysisStatus(id, controller.signal);
        if (cancelled) return;
        setStatusData(res);
        setFetchError(null);

        if (res.status === 'completed' || res.status === 'partial') {
          const graph = await api.getGraph(id);
          if (!cancelled) setGraphPreview(graph);
          return;
        }

        if (res.status === 'failed') {
          return;
        }

        timer = window.setTimeout(poll, 800);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        setFetchError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to fetch analysis status.'
        );
      }
    }

    poll();

    return () => {
      cancelled = true;
      controller.abort();
      if (timer) window.clearTimeout(timer);
    };
  }, [id]);

  async function handleRetry() {
    if (!statusData?.repository.owner || !statusData?.repository.name) {
      navigate('/');
      return;
    }
    setRetrying(true);
    try {
      const url = `https://github.com/${statusData.repository.owner}/${statusData.repository.name}`;
      const res = await api.analyzeRepository(url);
      navigate(`/analysis/${res.analysisId}`);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRetrying(false);
    }
  }

  const isFailed = statusData?.status === 'failed' || Boolean(fetchError);
  const isComplete = statusData?.status === 'completed' || statusData?.status === 'partial';
  const completedStagesCount =
    statusData?.stages.filter((s) => s.status === 'done').length ?? 0;

  return (
    <div className="bg-bg text-ink font-sans antialiased min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Compact Top Navigation */}
      <header className="relative z-10 border-b border-hairline cv-glass px-gutter-lg md:px-page-margin py-gutter-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
          <Link to="/" className="inline-flex items-center gap-gutter-sm">
            <CodeVerseLogo size={24} />
            <span className="font-title text-title-lg text-on-surface">CodeVerse</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-on-surface-secondary hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Change Repository</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-gutter-lg md:px-page-margin py-gutter-2xl">
        <div className="w-full max-w-4xl flex flex-col gap-gutter-xl">
          {/* Repository Header Card */}
          <section className="bg-surface-dark border border-hairline rounded-[12px] p-gutter-xl flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
            <div className="flex items-center gap-gutter-lg">
              <div className="w-12 h-12 rounded-lg bg-surface-container border border-outline flex items-center justify-center shrink-0">
                <GitHubIcon size={24} className="text-on-surface" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-on-surface-secondary">
                    {statusData?.repository.owner || 'github'} /
                  </span>
                  <h1 className="font-headline text-headline-md text-on-surface">
                    {statusData?.repository.name || 'repository'}
                  </h1>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container border border-outline font-mono text-mono-xs text-secondary">
                    Public
                  </span>
                  {statusData?.repository.isDemo && (
                    <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-mono-xs">
                      DEMO DATA
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-xs text-on-surface-secondary">
                  <span className="inline-flex items-center gap-1">
                    <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>branch: {statusData?.repository.branch || 'resolving...'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-node-backend" aria-hidden="true" />
                    <span>{statusData?.repository.language || 'JS / TS'}</span>
                  </span>
                </div>
              </div>
            </div>

            {isFailed ? (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-error-container text-on-error-container border border-error/40 font-mono text-mono-xs shrink-0 self-start md:self-auto">
                <span className="w-2 h-2 rounded-full bg-error" aria-hidden="true" />
                <span>Scan Failed</span>
              </span>
            ) : isComplete ? (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container border border-success/30 font-mono text-mono-xs shrink-0 self-start md:self-auto">
                <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                <span>{statusData?.isPartial ? 'Partial Universe Ready' : 'Universe Ready'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container border border-secondary/30 font-mono text-mono-xs shrink-0 self-start md:self-auto">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" aria-hidden="true" />
                <span>Scanning AST</span>
              </span>
            )}
          </section>

          {/* Error State */}
          {isFailed && (
            <section className="bg-surface-container border border-error/50 rounded-lg p-gutter-2xl flex flex-col gap-gutter-lg">
              <div className="flex items-start gap-gutter-lg">
                <div className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Unable to Index Repository
                  </h2>
                  <p className="font-body text-body-md text-on-surface-secondary">
                    {statusData?.error ||
                      fetchError ||
                      'The repository could not be accessed. Verify that it is a public GitHub repository containing JavaScript or TypeScript source files.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm border-t border-outline">
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={retrying}
                  className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-label-lg font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>{retrying ? 'Retrying...' : 'Retry Analysis'}</span>
                </button>
                <Link
                  to="/"
                  className="inline-flex items-center px-gutter-lg py-gutter-sm rounded bg-surface-secondary border border-outline text-on-surface font-label text-label-lg hover:border-secondary"
                >
                  Try Another URL
                </Link>
              </div>
            </section>
          )}

          {/* Scanning State */}
          {!isFailed && !isComplete && (
            <>
              {serverWaking && !statusData && (
                <div
                  role="status"
                  className="rounded-[12px] border border-hairline bg-surface-dark px-5 py-3 text-[13px] text-ink-secondary"
                >
                  The server is waking up — this can take a moment on free hosting.
                </div>
              )}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
              <div className="lg:col-span-5 bg-surface-container border border-outline rounded-lg p-gutter-xl flex flex-col items-center justify-between gap-gutter-lg">
                <div className="w-full flex items-center justify-between">
                  <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
                    Spatial Indexer
                  </span>
                  <span className="font-mono text-mono-md text-secondary tabular-nums">
                    {statusData?.progress ?? 5}%
                  </span>
                </div>

                <div className="relative w-56 h-56 flex items-center justify-center">
                  <ScanSphereCanvas />
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="font-display text-headline-lg text-on-surface tabular-nums">
                      {statusData?.progress ?? 5}%
                    </span>
                    <span className="font-mono text-mono-xs text-secondary">
                      Stage 0{Math.min(completedStagesCount + 1, 6)} / 06
                    </span>
                  </div>
                </div>

                <div className="w-full flex flex-col gap-gutter-sm">
                  <div className="w-full h-1.5 rounded-full bg-surface-secondary overflow-hidden border border-outline">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-300"
                      style={{ width: `${statusData?.progress ?? 5}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-outline text-center">
                    <div>
                      <div className="font-mono text-title-md text-on-surface tabular-nums">
                        {statusData?.metrics.files ?? 0}
                      </div>
                      <div className="font-label text-label-sm text-on-surface-secondary">
                        Files
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-title-md text-secondary tabular-nums">
                        {statusData?.metrics.edges ?? 0}
                      </div>
                      <div className="font-label text-label-sm text-on-surface-secondary">
                        Edges
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-title-md text-on-primary-container tabular-nums">
                        {statusData?.metrics.languages ?? 0}
                      </div>
                      <div className="font-label text-label-sm text-on-surface-secondary">
                        Languages
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-surface-container border border-outline rounded-lg p-gutter-xl flex flex-col justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Building Architecture Graph
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Parsing AST nodes, resolving imports, and constructing verified dependency
                    edges.
                  </p>
                </div>

                <ol className="flex flex-col gap-gutter-sm">
                  {(statusData?.stages || []).map((stage) => {
                    const isDone = stage.status === 'done';
                    const isActive = stage.status === 'in_progress';
                    return (
                      <li
                        key={stage.id}
                        className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded border ${
                          isActive
                            ? 'bg-primary-container/50 border-primary'
                            : 'bg-surface-secondary border-outline'
                        }`}
                      >
                        <div className="flex items-center gap-gutter-md">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                          ) : isActive ? (
                            <RefreshCw className="w-4 h-4 text-secondary animate-spin shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-on-surface-secondary shrink-0" />
                          )}
                          <span
                            className={`font-mono text-mono-sm ${
                              isDone || isActive
                                ? 'text-on-surface'
                                : 'text-on-surface-secondary'
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-mono-xs ${
                            isDone
                              ? 'text-success'
                              : isActive
                              ? 'text-secondary'
                              : 'text-on-surface-secondary'
                          }`}
                        >
                          {stage.detail || (isDone ? 'Done' : isActive ? 'In progress' : 'Queued')}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {statusData?.languageBreakdown && statusData.languageBreakdown.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-outline">
                    <span className="font-label text-label-md text-on-surface-secondary">
                      Detected Languages
                    </span>
                    <div className="flex items-center gap-gutter-lg font-mono text-mono-xs tabular-nums">
                      {statusData.languageBreakdown.map((lang) => (
                        <span
                          key={lang.name}
                          className="inline-flex items-center gap-1.5 text-on-surface"
                        >
                          <span className="w-2 h-2 rounded-full bg-node-backend" />
                          {lang.name} {lang.percentage}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
            </>
          )}

          {/* Complete State */}
          {isComplete && graphPreview && (
            <section className="bg-surface-container border border-outline rounded-lg p-gutter-2xl flex flex-col gap-gutter-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-xs text-success uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {graphPreview.statistics.isPartial
                        ? 'Partial Analysis Complete'
                        : 'Analysis Complete'}
                    </span>
                  </span>
                  <h2 className="font-headline text-headline-lg text-on-surface">
                    Your Code Universe is ready.
                  </h2>
                  <p className="font-body text-body-md text-on-surface-secondary">
                    {graphPreview.statistics.analyzedFiles} source files and{' '}
                    {graphPreview.statistics.dependencies} verified dependency connections have
                    been indexed for 3D exploration.
                  </p>
                  {graphPreview.statistics.partialReason && (
                    <p className="font-mono text-mono-xs text-warning mt-1">
                      Note: {graphPreview.statistics.partialReason}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-gutter-md">
                  <button
                    type="button"
                    onClick={() => navigate(`/explorer/${id}`)}
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover font-label text-label-lg font-semibold transition-colors duration-state-change cursor-pointer"
                  >
                    <span>Enter Code Universe</span>
                    <Box className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-md pt-gutter-lg border-t border-outline">
                <div className="bg-surface-secondary border border-outline rounded p-gutter-md">
                  <div className="font-mono text-headline-md text-on-surface tabular-nums">
                    {graphPreview.statistics.analyzedFiles}
                  </div>
                  <div className="font-label text-label-sm text-on-surface-secondary">
                    Analyzed Files
                  </div>
                </div>
                <div className="bg-surface-secondary border border-outline rounded p-gutter-md">
                  <div className="font-mono text-headline-md text-on-surface tabular-nums">
                    {graphPreview.statistics.directories}
                  </div>
                  <div className="font-label text-label-sm text-on-surface-secondary">
                    Directories
                  </div>
                </div>
                <div className="bg-surface-secondary border border-outline rounded p-gutter-md">
                  <div className="font-mono text-headline-md text-primary tabular-nums">
                    {Object.values(graphPreview.statistics.clusterCounts || {}).filter((c) => c > 0).length || 1}
                  </div>
                  <div className="font-label text-label-sm text-on-surface-secondary">
                    Detected Clusters
                  </div>
                </div>
                <div className="bg-surface-secondary border border-outline rounded p-gutter-md">
                  <div className="font-mono text-headline-md text-secondary tabular-nums">
                    {graphPreview.statistics.dependencies}
                  </div>
                  <div className="font-label text-label-sm text-on-surface-secondary">
                    Dependencies
                  </div>
                </div>
                <div className="bg-surface-secondary border border-outline rounded p-gutter-md col-span-2 sm:col-span-1">
                  <div className="font-mono text-headline-sm text-on-surface truncate">
                    {graphPreview.repository.language}
                  </div>
                  <div className="font-label text-label-sm text-on-surface-secondary">
                    Primary Language
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
