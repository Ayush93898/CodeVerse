import { ValidationError } from '../../utils/errors.js';

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
}

const GITHUB_SEGMENT_RE = /^[A-Za-z0-9_.-]+$/;

export function parseGitHubUrl(rawUrl: string): ParsedGitHubRepo {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ValidationError('Repository URL cannot be empty.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError(
      'Invalid URL format. Enter a public GitHub URL like https://github.com/owner/repository'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ValidationError('Only HTTP/HTTPS GitHub URLs are supported.');
  }

  if (parsed.hostname.toLowerCase() !== 'github.com') {
    throw new ValidationError('Only github.com repository URLs are supported.');
  }

  const segments = parsed.pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);

  if (segments.length !== 2) {
    throw new ValidationError(
      'Enter a repository root URL in the format https://github.com/owner/repository'
    );
  }

  const owner = segments[0];
  let repo = segments[1];
  if (repo.endsWith('.git')) {
    repo = repo.slice(0, -4);
  }

  if (
    !owner ||
    !repo ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..' ||
    !GITHUB_SEGMENT_RE.test(owner) ||
    !GITHUB_SEGMENT_RE.test(repo)
  ) {
    throw new ValidationError('Invalid GitHub owner or repository name.');
  }

  return { owner, repo };
}

export function normalizeRepoPath(rawPath: string): string {
  const forward = rawPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const parts: string[] = [];
  for (const part of forward.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      throw new ValidationError(`Invalid path traversal detected: ${rawPath}`);
    }
    parts.push(part);
  }
  return parts.join('/');
}

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  'vendor',
  '.next',
  '.nuxt',
  '.cache',
  'out',
  '.turbo',
  '.vercel',
  '__pycache__',
]);

const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'composer.lock',
  'Cargo.lock',
]);

const SUPPORTED_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx']);

export function getFileExtension(filePath: string): string {
  const lastSlash = filePath.lastIndexOf('/');
  const fileName = lastSlash >= 0 ? filePath.slice(lastSlash + 1) : filePath;
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex <= 0) return '';
  return fileName.slice(dotIndex).toLowerCase();
}

export function shouldIgnorePath(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  if (!normalized) return true;

  const segments = normalized.split('/');
  for (let i = 0; i < segments.length - 1; i++) {
    if (IGNORED_DIRS.has(segments[i])) {
      return true;
    }
  }

  const fileName = segments[segments.length - 1];
  if (IGNORED_FILES.has(fileName)) return true;
  if (fileName.endsWith('.min.js') || fileName.endsWith('.min.mjs')) return true;
  if (fileName.endsWith('.d.ts')) return true;

  return false;
}

export function isSupportedSourceFile(filePath: string): boolean {
  if (shouldIgnorePath(filePath)) return false;
  const ext = getFileExtension(filePath);
  return SUPPORTED_EXTENSIONS.has(ext);
}

export function isConfigFile(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  const fileName = normalized.split('/').pop() || '';
  return (
    fileName === 'package.json' ||
    fileName === 'tsconfig.json' ||
    /^tsconfig\.[a-zA-Z0-9_-]+\.json$/.test(fileName)
  );
}

export function isReadmeFile(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return /^readme(\.md|\.txt)?$/i.test(normalized);
}
