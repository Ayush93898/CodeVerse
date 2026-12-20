import { describe, expect, it } from 'vitest';
import { CodebaseGraph } from '@codeverse/shared';
import { parseSourceFile } from '../engine/parser/ast-parser.js';
import { ModuleResolver } from '../engine/resolver/module-resolver.js';
import { extractPackageExportMap } from '../engine/resolver/package-exports.js';
import { buildHierarchy } from '../engine/graph-builder/hierarchy-builder.js';
import { buildDependencies } from '../engine/graph-builder/dependency-builder.js';
import { computeChangeImpact } from '../modules/graph/impact.engine.js';
import { buildOnboardingBundle } from '../modules/graph/onboarding.builder.js';
import { retrieveOverviewContext } from '../modules/assistant/context-retriever.js';
import { mergeGroqContinuation } from '../modules/assistant/assistant.service.js';
import { AnalysisJob } from '../modules/analysis/analysis.store.js';

describe('Task 2: Recursive package.json exports & self-reference resolution', () => {
  const pkgJson = JSON.stringify({
    name: '@acme/state',
    main: './dist/index.js',
    exports: {
      '.': {
        import: {
          types: './dist/esm/index.d.mts',
          default: './dist/esm/index.mjs',
        },
        require: './dist/index.js',
      },
      './react': {
        import: './dist/esm/react.mjs',
      },
      './vanilla': './dist/esm/vanilla.mjs',
      './middleware': {
        import: './dist/esm/middleware.mjs',
      },
      './missing': './dist/esm/does-not-exist.mjs',
    },
  });

  const files = [
    'src/index.ts',
    'src/react.ts',
    'src/vanilla.ts',
    'src/middleware.ts',
    'src/middleware/persist.ts',
    'tests/basic.test.tsx',
  ];

  it('recursively resolves nested conditional export subpaths to existing source files only', () => {
    const res = extractPackageExportMap(pkgJson, new Set(files));
    expect(res.packageName).toBe('@acme/state');
    expect(res.subpathToSource.get('.')).toBe('src/index.ts');
    expect(res.subpathToSource.get('./react')).toBe('src/react.ts');
    expect(res.subpathToSource.get('./vanilla')).toBe('src/vanilla.ts');
    expect(res.subpathToSource.get('./middleware')).toBe('src/middleware.ts');
    expect(res.subpathToSource.has('./missing')).toBe(false);
  });

  it('resolves self-referencing package imports while leaving external packages unresolved', () => {
    const resolver = new ModuleResolver(files, undefined, pkgJson);
    expect(resolver.resolve('tests/basic.test.tsx', '@acme/state')).toBe('src/index.ts');
    expect(resolver.resolve('tests/basic.test.tsx', '@acme/state/react')).toBe('src/react.ts');
    expect(resolver.resolve('tests/basic.test.tsx', '@acme/state/middleware')).toBe(
      'src/middleware.ts'
    );
    expect(resolver.resolve('tests/basic.test.tsx', 'react')).toBeNull();
    expect(resolver.resolve('tests/basic.test.tsx', '@acme/state/missing')).toBeNull();
  });

  it('propagates self-referencing imports into impact analysis', () => {
    const parsed = [
      parseSourceFile('src/index.ts', "export * from './react';"),
      parseSourceFile('src/react.ts', "import { createStore } from './vanilla'; export const create = createStore;"),
      parseSourceFile('src/vanilla.ts', 'export function createStore() {}'),
      parseSourceFile('tests/basic.test.tsx', "import { create } from '@acme/state/react'; create();"),
    ];
    const resolver = new ModuleResolver(
      parsed.map((f) => f.path),
      undefined,
      pkgJson
    );
    const deps = buildDependencies(parsed, resolver);
    const hierarchy = buildHierarchy(
      { owner: 'acme', name: 'state', branch: 'main', commitSha: 's', language: 'TypeScript' },
      parsed,
      pkgJson
    );
    const graph: CodebaseGraph = {
      repository: { owner: 'acme', name: 'state', branch: 'main', commitSha: 's', language: 'TypeScript' },
      nodes: hierarchy.nodes,
      edges: [...hierarchy.edges, ...deps.edges],
      statistics: {
        totalFiles: parsed.length,
        analyzedFiles: parsed.length,
        skippedFiles: 0,
        directories: hierarchy.directoryCount,
        dependencies: deps.edges.length,
        detectedLanguages: ['TypeScript'],
        clusterCounts: hierarchy.clusterCounts,
      },
    };

    const impact = computeChangeImpact(graph, 'file:src/vanilla.ts', 3, ['IMPORTS', 'RE_EXPORTS']);
    const affectedPaths = impact.levels.flatMap((l) => l.nodes.map((n) => n.path));
    expect(affectedPaths).toContain('src/react.ts');
    expect(affectedPaths).toContain('tests/basic.test.tsx');
  });
});

describe('Task 3: Unified architecture classification', () => {
  it('does not classify library middleware as backend in hierarchy clusterCounts', () => {
    const pkgJson = JSON.stringify({ name: 'state-lib', exports: { '.': './src/index.ts' } });
    const parsed = [
      parseSourceFile('src/index.ts', 'export const a = 1;'),
      parseSourceFile('src/middleware/persist.ts', 'export const persist = () => {};'),
      parseSourceFile('src/middleware/devtools.ts', 'export const devtools = () => {};'),
    ];
    const hierarchy = buildHierarchy(
      { owner: 'org', name: 'state-lib', branch: 'main', commitSha: 's', language: 'TypeScript' },
      parsed,
      pkgJson
    );
    expect(hierarchy.clusterCounts.backend).toBe(0);
    expect(hierarchy.clusterCounts.utilities).toBe(3);
  });

  it('classifies Express backend middleware under backend', () => {
    const parsed = [
      parseSourceFile('src/routes/auth.routes.ts', "import { Router } from 'express'; const router = Router(); router.post('/login', fn);"),
      parseSourceFile('src/middleware/auth.middleware.ts', 'export function requireAuth() {}'),
    ];
    const hierarchy = buildHierarchy(
      { owner: 'org', name: 'api', branch: 'main', commitSha: 's', language: 'TypeScript' },
      parsed
    );
    expect(hierarchy.clusterCounts.backend).toBe(2);
  });
});

describe('Task 1 & Task 4: Balanced full-stack overview context & evidence-based recommendations', () => {
  it('includes both frontend and backend files in full-stack overview context and omits nonexistent controllers', () => {
    const parsed = [
      ...Array.from({ length: 18 }, (_, i) =>
        parseSourceFile(`client/src/components/Comp${i}.tsx`, `export function Comp${i}() { return <div />; }`)
      ),
      parseSourceFile('client/src/main.tsx', "import { App } from './App';"),
      parseSourceFile('client/src/App.tsx', 'export function App() { return <main />; }'),
      parseSourceFile('server/src/app.ts', "import { aiRouter } from './routes/aiRoutes';"),
      parseSourceFile('server/src/routes/aiRoutes.ts', "import { Router } from 'express'; const r = Router(); r.post('/explain', fn);"),
      parseSourceFile('server/src/services/groqService.ts', 'export async function callGroq() {}'),
    ];
    const hierarchy = buildHierarchy(
      { owner: 'dev', name: 'fullstack-app', branch: 'main', commitSha: 's', language: 'TypeScript' },
      parsed
    );
    const graph: CodebaseGraph = {
      repository: { owner: 'dev', name: 'fullstack-app', branch: 'main', commitSha: 's', language: 'TypeScript' },
      nodes: hierarchy.nodes,
      edges: hierarchy.edges,
      statistics: {
        totalFiles: parsed.length,
        analyzedFiles: parsed.length,
        skippedFiles: 0,
        directories: hierarchy.directoryCount,
        dependencies: 0,
        detectedLanguages: ['TypeScript', 'TSX'],
        clusterCounts: hierarchy.clusterCounts,
      },
    };
    const job: AnalysisJob = {
      analysisId: 'fs-1',
      cacheKey: 'dev/fullstack-app',
      repositoryUrl: 'https://github.com/dev/fullstack-app',
      status: 'completed',
      progress: 100,
      currentStage: 'done',
      stages: [],
      repository: graph.repository,
      metrics: { files: parsed.length, edges: 0, languages: 2 },
      graph,
      sourceFiles: new Map(parsed.map((p) => [p.path, '// src'])),
      aiExplanationCache: new Map(),
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    };

    const overviewCtx = retrieveOverviewContext(job);
    const paths = overviewCtx.files.map((f) => f.node.path);
    expect(paths).toContain('server/src/app.ts');
    expect(paths).toContain('server/src/routes/aiRoutes.ts');
    expect(paths).toContain('server/src/services/groqService.ts');
    expect(paths).toContain('client/src/main.tsx');

    const onboarding = buildOnboardingBundle(job);
    expect(onboarding.repoKind).toBe('fullstack');
    // Zero controllers in this fixture -> must NOT recommend controllers
    expect(onboarding.explorationRecommendations.join(' ').toLowerCase()).not.toContain('controller');
  });
});

describe('Phase 3.2: Groq continuation & truncation handling', () => {
  it('merges continuation cleanly when complete and appends notice when still truncated', () => {
    const complete = mergeGroqContinuation('Part 1', 'Part 2', false);
    expect(complete).toBe('Part 1 Part 2');
    expect(complete).not.toContain('may be incomplete');

    const truncated = mergeGroqContinuation('Part 1', 'Part 2', true);
    expect(truncated).toContain('Part 1 Part 2');
    expect(truncated).toContain('may be incomplete');
  });
});
