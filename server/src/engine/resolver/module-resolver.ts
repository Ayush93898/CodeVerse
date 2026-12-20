import path from 'path';
import {
  extractPackageExportMap,
  PackageExportResolution,
  resolveExportTargetToSource,
} from './package-exports.js';

export interface TsPathConfig {
  baseUrl?: string;
  paths: Record<string, string[]>;
}

const CANDIDATE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];

function stripJsonComments(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,\s*([\]}])/g, '$1');
}

export function parseTsConfigPaths(tsconfigRaw?: string): TsPathConfig {
  if (!tsconfigRaw) return { paths: {} };
  try {
    const parsed = JSON.parse(stripJsonComments(tsconfigRaw)) as {
      compilerOptions?: {
        baseUrl?: string;
        paths?: Record<string, string[]>;
      };
    };
    const baseUrl = parsed.compilerOptions?.baseUrl?.replace(/^\.\//, '').replace(/\/$/, '');
    const paths = parsed.compilerOptions?.paths ?? {};
    return { baseUrl, paths };
  } catch {
    return { paths: {} };
  }
}

export class ModuleResolver {
  private readonly fileSet: Set<string>;
  private readonly tsConfig: TsPathConfig;
  private readonly pkgExports: PackageExportResolution;

  constructor(filePaths: string[], tsconfigRaw?: string, packageJsonRaw?: string) {
    this.fileSet = new Set(filePaths);
    this.tsConfig = parseTsConfigPaths(tsconfigRaw);
    this.pkgExports = extractPackageExportMap(packageJsonRaw, this.fileSet);
  }

  public resolve(fromFile: string, specifier: string): string | null {
    // 1. Relative import
    if (specifier.startsWith('./') || specifier.startsWith('../') || specifier === '.' || specifier === '..') {
      const fromDir = path.posix.dirname(fromFile);
      const joined = path.posix.normalize(path.posix.join(fromDir, specifier));
      return this.tryCandidates(joined);
    }

    // 2. TypeScript path aliases
    for (const [aliasPattern, targets] of Object.entries(this.tsConfig.paths)) {
      if (aliasPattern.endsWith('/*')) {
        const prefix = aliasPattern.slice(0, -1); // keep trailing '/'
        if (specifier.startsWith(prefix)) {
          const rest = specifier.slice(prefix.length);
          for (const target of targets) {
            const targetBase = target.endsWith('/*') ? target.slice(0, -1) : target;
            const combined = this.joinWithBaseUrl(targetBase + rest);
            const resolved = this.tryCandidates(combined);
            if (resolved) return resolved;
          }
        }
      } else if (specifier === aliasPattern) {
        for (const target of targets) {
          const combined = this.joinWithBaseUrl(target);
          const resolved = this.tryCandidates(combined);
          if (resolved) return resolved;
        }
      }
    }

    // 3. baseUrl-relative non-relative import (e.g. 'src/utils/foo')
    if (this.tsConfig.baseUrl || specifier.startsWith('src/')) {
      const candidate = this.tsConfig.baseUrl
        ? path.posix.normalize(path.posix.join(this.tsConfig.baseUrl, specifier))
        : specifier;
      const resolved = this.tryCandidates(candidate);
      if (resolved) return resolved;
    }

    // 4. Self-referencing package import (e.g. import { create } from '<pkgName>/react')
    if (this.pkgExports.packageName) {
      const pkgName = this.pkgExports.packageName;
      if (specifier === pkgName || specifier.startsWith(`${pkgName}/`)) {
        const subpath =
          specifier === pkgName ? '.' : `./${specifier.slice(pkgName.length + 1)}`;

        const directMatch = this.pkgExports.subpathToSource.get(subpath);
        if (directMatch) return directMatch;

        for (const wc of this.pkgExports.wildcardMappings) {
          if (subpath.startsWith(wc.subpathPrefix)) {
            const rest = subpath.slice(wc.subpathPrefix.length);
            const candidate = resolveExportTargetToSource(
              `${wc.targetPrefix}${rest}`,
              this.fileSet
            );
            if (candidate) return candidate;
          }
        }
      }
    }

    return null;
  }

  private joinWithBaseUrl(target: string): string {
    const cleanTarget = target.replace(/^\.\//, '');
    if (this.tsConfig.baseUrl) {
      return path.posix.normalize(path.posix.join(this.tsConfig.baseUrl, cleanTarget));
    }
    return path.posix.normalize(cleanTarget);
  }

  private tryCandidates(basePath: string): string | null {
    const clean = basePath.replace(/^\/+/, '');
    if (this.fileSet.has(clean)) {
      return clean;
    }

    // Handle ESM TypeScript imports where '.js' refers to '.ts' or '.tsx'
    if (clean.endsWith('.js') || clean.endsWith('.jsx') || clean.endsWith('.mjs')) {
      const stem = clean.replace(/\.(js|jsx|mjs)$/, '');
      for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
        if (this.fileSet.has(stem + ext)) {
          return stem + ext;
        }
      }
    }

    // Try appending extensions
    for (const ext of CANDIDATE_EXTENSIONS) {
      if (this.fileSet.has(clean + ext)) {
        return clean + ext;
      }
    }

    // Try index files inside directory
    for (const ext of CANDIDATE_EXTENSIONS) {
      const indexCandidate = `${clean}/index${ext}`;
      if (this.fileSet.has(indexCandidate)) {
        return indexCandidate;
      }
    }

    return null;
  }
}
