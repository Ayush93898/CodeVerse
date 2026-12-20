import { describe, expect, it } from 'vitest';
import {
  isSupportedSourceFile,
  normalizeRepoPath,
  parseGitHubUrl,
  shouldIgnorePath,
} from '../engine/scanner/file-filter.js';
import { parseSourceFile } from '../engine/parser/ast-parser.js';
import { ModuleResolver } from '../engine/resolver/module-resolver.js';
import { buildHierarchy } from '../engine/graph-builder/hierarchy-builder.js';
import { buildDependencies } from '../engine/graph-builder/dependency-builder.js';
import { validateCodebaseGraph } from '../engine/graph-builder/graph-validator.js';
import { buildExecutionFlows } from '../modules/graph/graph.builder.js';
import { DEMO_CONFIG_FILES, DEMO_FILES, DEMO_REPOSITORY_META } from '../engine/demo-fixture.js';

describe('GitHub URL validation & file filtering', () => {
  it('accepts standard, trailing slash, and .git GitHub URLs', () => {
    expect(parseGitHubUrl('https://github.com/expressjs/express')).toEqual({
      owner: 'expressjs',
      repo: 'express',
    });
    expect(parseGitHubUrl('https://github.com/expressjs/express/')).toEqual({
      owner: 'expressjs',
      repo: 'express',
    });
    expect(parseGitHubUrl('https://github.com/expressjs/express.git')).toEqual({
      owner: 'expressjs',
      repo: 'express',
    });
  });

  it('rejects empty, non-github, or malformed URLs', () => {
    expect(() => parseGitHubUrl('')).toThrow();
    expect(() => parseGitHubUrl('https://gitlab.com/owner/repo')).toThrow();
    expect(() => parseGitHubUrl('https://github.com/onlyowner')).toThrow();
    expect(() => parseGitHubUrl('not-a-url')).toThrow();
  });

  it('prevents path traversal in normalizeRepoPath', () => {
    expect(() => normalizeRepoPath('../secret.ts')).toThrow();
    expect(normalizeRepoPath('/src/./utils/a.ts')).toBe('src/utils/a.ts');
  });

  it('filters out ignored directories and unsupported files', () => {
    expect(shouldIgnorePath('node_modules/pkg/index.js')).toBe(true);
    expect(shouldIgnorePath('dist/server.js')).toBe(true);
    expect(shouldIgnorePath('package-lock.json')).toBe(true);
    expect(shouldIgnorePath('src/types.d.ts')).toBe(true);
    expect(isSupportedSourceFile('src/services/auth.service.ts')).toBe(true);
    expect(isSupportedSourceFile('src/components/Login.tsx')).toBe(true);
    expect(isSupportedSourceFile('assets/logo.png')).toBe(false);
  });
});

describe('AST parser, resolver, graph builder, and flow generator', () => {
  it('extracts ES imports, dynamic imports, requires, exports, and routes', () => {
    const code = `
      import { Router } from 'express';
      import { authController } from '../controllers/auth.controller';
      const cfg = require('../config/env');
      export { helper } from './helper';
      export const authRouter = Router();
      authRouter.post('/login', authController.login);
      export function ping() { return 'pong'; }
    `;
    const parsed = parseSourceFile('src/routes/auth.routes.ts', code);
    expect(parsed.classification).toBe('route');
    expect(parsed.imports.map((i) => i.type)).toEqual([
      'IMPORTS',
      'IMPORTS',
      'REQUIRES',
      'RE_EXPORTS',
    ]);
    expect(parsed.routes).toHaveLength(1);
    expect(parsed.routes[0]).toMatchObject({
      method: 'POST',
      routePath: '/login',
      handlerObject: 'authController',
      handlerName: 'login',
    });
    expect(parsed.exports.some((e) => e.name === 'ping()')).toBe(true);
  });

  it('resolves relative imports, index files, and TypeScript path aliases', () => {
    const resolver = new ModuleResolver(
      [
        'src/components/LoginForm.tsx',
        'src/utils/api.client.ts',
        'src/services/index.ts',
      ],
      DEMO_CONFIG_FILES['tsconfig.json']
    );

    expect(resolver.resolve('src/components/LoginForm.tsx', '@/utils/api.client')).toBe(
      'src/utils/api.client.ts'
    );
    expect(resolver.resolve('src/components/LoginForm.tsx', '../services')).toBe(
      'src/services/index.ts'
    );
    expect(resolver.resolve('src/components/LoginForm.tsx', 'react')).toBeNull();
  });

  it('builds a validated graph and static execution flows from demo fixture', () => {
    const parsedFiles = DEMO_FILES.map((f) => parseSourceFile(f.path, f.content));
    const resolver = new ModuleResolver(
      parsedFiles.map((f) => f.path),
      DEMO_CONFIG_FILES['tsconfig.json']
    );
    const deps = buildDependencies(parsedFiles, resolver);
    const hierarchy = buildHierarchy(DEMO_REPOSITORY_META, parsedFiles);

    const graph = validateCodebaseGraph({
      repository: DEMO_REPOSITORY_META,
      nodes: hierarchy.nodes,
      edges: [...hierarchy.edges, ...deps.edges],
      statistics: {
        totalFiles: DEMO_FILES.length,
        analyzedFiles: parsedFiles.length,
        skippedFiles: 0,
        directories: hierarchy.directoryCount,
        dependencies: deps.edges.length,
        detectedLanguages: ['TypeScript', 'TSX'],
        clusterCounts: hierarchy.clusterCounts,
      },
    });

    expect(graph.nodes.length).toBeGreaterThan(10);
    expect(graph.edges.some((e) => e.type === 'ROUTE_USES')).toBe(true);

    const parsedMap = new Map(parsedFiles.map((f) => [f.path, f]));
    const flows = buildExecutionFlows(graph, parsedMap);
    expect(flows.length).toBeGreaterThan(0);
    expect(flows[0].steps.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects graphs with dangling edge endpoints', () => {
    expect(() =>
      validateCodebaseGraph({
        repository: DEMO_REPOSITORY_META,
        nodes: [
          {
            id: 'root',
            label: 'repo',
            path: 'o/r',
            kind: 'root',
            fileType: 'repo',
            classification: 'root',
            importsCount: 0,
            exportsCount: 0,
            loc: 0,
            symbols: [],
          },
        ],
        edges: [
          {
            id: 'bad-edge',
            source: 'root',
            target: 'missing-node',
            type: 'IMPORTS',
          },
        ],
        statistics: {
          totalFiles: 0,
          analyzedFiles: 0,
          skippedFiles: 0,
          directories: 0,
          dependencies: 1,
          detectedLanguages: [],
        },
      })
    ).toThrow(/Dangling edge target/);
  });
});
