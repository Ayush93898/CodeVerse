import pLimit from 'p-limit';
import { RepositoryMetadata } from '@codeverse/shared';
import { env } from '../../config/env.js';
import { GitHubError, NotFoundError } from '../../utils/errors.js';
import {
  isConfigFile,
  isReadmeFile,
  isSupportedSourceFile,
  normalizeRepoPath,
} from './file-filter.js';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';

export interface ScannedFile {
  path: string;
  size: number;
  content: string;
}

export interface ScanResult {
  repository: RepositoryMetadata;
  files: ScannedFile[];
  configFiles: Record<string, string>;
  readmeContent?: string;
  totalTreeFiles: number;
  skippedFiles: number;
  isPartial: boolean;
  partialReason?: string;
}

interface GitHubRepoApiResponse {
  name: string;
  private: boolean;
  default_branch: string;
  language: string | null;
  description: string | null;
  stargazers_count: number;
  owner: { login: string };
}

interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

interface GitHubTreeResponse {
  sha: string;
  truncated: boolean;
  tree: GitHubTreeItem[];
}

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'CodeVerse-Analyzer/1.0',
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(endpoint: string, attempt = 0): Promise<T> {
  const url = `${GITHUB_API_BASE}${endpoint}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url, {
      headers: buildGitHubHeaders(),
      redirect: 'error',
      signal: controller.signal,
    });

    if (res.status === 404) {
      throw new NotFoundError(
        'Repository not found or is private. CodeVerse only supports public GitHub repositories.',
        'REPO_NOT_FOUND'
      );
    }

    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get('x-ratelimit-remaining');
      if (remaining === '0' || res.status === 429) {
        throw new GitHubError(
          'GitHub API rate limit exceeded. Please try again later or configure a GITHUB_TOKEN.',
          429,
          'GITHUB_RATE_LIMIT'
        );
      }
      throw new GitHubError(
        'Access to this GitHub repository was denied. Only public repositories are supported.',
        403,
        'GITHUB_FORBIDDEN'
      );
    }

    if (!res.ok) {
      throw new GitHubError(
        `GitHub API returned status ${res.status}`,
        502,
        'GITHUB_API_ERROR'
      );
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof NotFoundError || err instanceof GitHubError) {
      throw err;
    }
    if (attempt < 1) {
      await new Promise((r) => setTimeout(r, 600));
      return fetchGitHubJson<T>(endpoint, attempt + 1);
    }
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    throw new GitHubError(
      isTimeout
        ? 'GitHub API request timed out. Please try again.'
        : `Failed to reach GitHub API. Check network connectivity and try again.${detail}`,
      502,
      'GITHUB_NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchRawContent(
  owner: string,
  repo: string,
  commitSha: string,
  filePath: string
): Promise<string> {
  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const url = `${GITHUB_RAW_BASE}/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/${encodeURIComponent(commitSha)}/${encodedPath}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CodeVerse-Analyzer/1.0' },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const contentLengthHeader = res.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > env.MAX_FILE_SIZE_BYTES) {
        throw new Error(`File exceeds maximum allowed size (${env.MAX_FILE_SIZE_BYTES} bytes)`);
      }
    }

    if (!res.body) {
      return await res.text();
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > env.MAX_FILE_SIZE_BYTES) {
          await reader.cancel();
          throw new Error(`File stream exceeded maximum allowed size (${env.MAX_FILE_SIZE_BYTES} bytes)`);
        }
        chunks.push(value);
      }
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks));
  } finally {
    clearTimeout(timeout);
  }
}

export async function scanGitHubRepository(
  owner: string,
  repo: string,
  onProgress?: (stage: 'metadata' | 'tree' | 'download', info?: Record<string, unknown>) => void
): Promise<ScanResult> {
  onProgress?.('metadata');

  const repoMeta = await fetchGitHubJson<GitHubRepoApiResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  );

  if (repoMeta.private) {
    throw new GitHubError(
      'Private repositories are not supported in CodeVerse.',
      403,
      'PRIVATE_REPO_UNSUPPORTED'
    );
  }

  const branch = repoMeta.default_branch || 'main';
  const branchInfo = await fetchGitHubJson<{ commit: { sha: string } }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/branches/${encodeURIComponent(branch)}`
  );
  const commitSha = branchInfo.commit.sha;

  onProgress?.('tree', { branch, commitSha });

  const treeRes = await fetchGitHubJson<GitHubTreeResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`
  );

  const blobs = treeRes.tree.filter((item) => item.type === 'blob');
  if (blobs.length === 0) {
    throw new GitHubError('This repository appears to be empty.', 422, 'EMPTY_REPO');
  }

  const sourceCandidates: GitHubTreeItem[] = [];
  const configCandidates: GitHubTreeItem[] = [];
  let readmeItem: GitHubTreeItem | undefined;
  let skippedFiles = 0;

  for (const item of blobs) {
    const cleanPath = normalizeRepoPath(item.path);
    if (!cleanPath) continue;

    if (isReadmeFile(cleanPath) && !readmeItem) {
      readmeItem = { ...item, path: cleanPath };
    }

    if (isConfigFile(cleanPath)) {
      if ((item.size ?? 0) <= env.MAX_FILE_SIZE_BYTES) {
        configCandidates.push({ ...item, path: cleanPath });
      }
      continue;
    }

    if (isSupportedSourceFile(cleanPath)) {
      if ((item.size ?? 0) > env.MAX_FILE_SIZE_BYTES) {
        skippedFiles++;
        continue;
      }
      sourceCandidates.push({ ...item, path: cleanPath });
    } else {
      skippedFiles++;
    }
  }

  if (sourceCandidates.length === 0) {
    throw new GitHubError(
      'No supported JavaScript or TypeScript source files were found in this repository.',
      422,
      'NO_ANALYZABLE_FILES'
    );
  }

  let isPartial = treeRes.truncated;
  const partialReasons: string[] = [];
  if (treeRes.truncated) {
    partialReasons.push('GitHub repository tree was truncated due to repository size.');
  }

  let filesToDownload = sourceCandidates;
  if (filesToDownload.length > env.MAX_ANALYZED_FILES) {
    skippedFiles += filesToDownload.length - env.MAX_ANALYZED_FILES;
    filesToDownload = filesToDownload.slice(0, env.MAX_ANALYZED_FILES);
    isPartial = true;
    partialReasons.push(
      `Analyzed the first ${env.MAX_ANALYZED_FILES} source files (limit: ${env.MAX_ANALYZED_FILES}).`
    );
  }

  onProgress?.('download', { totalToDownload: filesToDownload.length });

  const limit = pLimit(env.DOWNLOAD_CONCURRENCY);
  let totalBytes = 0;
  let byteLimitReached = false;
  const downloadedFiles: ScannedFile[] = [];

  await Promise.all(
    filesToDownload.map((item) =>
      limit(async () => {
        if (byteLimitReached) {
          skippedFiles++;
          return;
        }
        try {
          const content = await fetchRawContent(owner, repo, commitSha, item.path);
          const byteLen = Buffer.byteLength(content, 'utf8');
          if (byteLen > env.MAX_FILE_SIZE_BYTES) {
            skippedFiles++;
            return;
          }
          if (totalBytes + byteLen > env.MAX_TOTAL_SOURCE_BYTES) {
            byteLimitReached = true;
            isPartial = true;
            skippedFiles++;
            return;
          }
          totalBytes += byteLen;
          downloadedFiles.push({
            path: item.path,
            size: byteLen,
            content,
          });
        } catch {
          skippedFiles++;
        }
      })
    )
  );

  if (byteLimitReached) {
    partialReasons.push(
      `Stopped downloading after reaching ${Math.round(
        env.MAX_TOTAL_SOURCE_BYTES / (1024 * 1024)
      )} MB source text budget.`
    );
  }

  const configFiles: Record<string, string> = {};
  await Promise.all(
    configCandidates.slice(0, 10).map((cfg) =>
      limit(async () => {
        try {
          configFiles[cfg.path] = await fetchRawContent(owner, repo, commitSha, cfg.path);
        } catch {
          // Non-fatal if a config file fails to download
        }
      })
    )
  );

  let readmeContent: string | undefined;
  if (readmeItem && (readmeItem.size ?? 0) <= env.MAX_FILE_SIZE_BYTES) {
    try {
      readmeContent = await fetchRawContent(owner, repo, commitSha, readmeItem.path);
    } catch {
      // Non-fatal
    }
  }

  return {
    repository: {
      owner: repoMeta.owner.login,
      name: repoMeta.name,
      branch,
      commitSha,
      language: repoMeta.language || 'TypeScript',
      description: repoMeta.description || undefined,
      stars: repoMeta.stargazers_count,
      isDemo: false,
    },
    files: downloadedFiles,
    configFiles,
    readmeContent,
    totalTreeFiles: blobs.length,
    skippedFiles,
    isPartial,
    partialReason: partialReasons.length > 0 ? partialReasons.join(' ') : undefined,
  };
}
