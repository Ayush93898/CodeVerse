import { describe, expect, it } from 'vitest';
import { CodebaseGraph } from '@codeverse/shared';
import { AnalysisJob } from '../modules/analysis/analysis.store.js';
import { retrieveContextForQuestion } from '../modules/assistant/context-retriever.js';

function createFixtureJob(): AnalysisJob {
  const pkgJson = JSON.stringify({
    name: 'generic-state-lib',
    main: './dist/index.js',
    module: './esm/index.mjs',
    exports: {
      '.': './esm/index.mjs',
      './react': './esm/react.mjs',
      './middleware': './esm/middleware.mjs',
    },
  });

  const nodes: CodebaseGraph['nodes'] = [
    {
      id: 'root',
      label: 'generic-state-lib',
      path: 'org/generic-state-lib',
      kind: 'root',
      fileType: 'repo',
      classification: 'root',
      importsCount: 0,
      exportsCount: 0,
      loc: 200,
      symbols: [],
    },
    {
      id: 'file:src/index.ts',
      label: 'index.ts',
      path: 'src/index.ts',
      kind: 'file',
      fileType: 'ts',
      classification: 'utility',
      importsCount: 1,
      exportsCount: 2,
      loc: 10,
      symbols: ['create'],
    },
    {
      id: 'file:src/react.ts',
      label: 'react.ts',
      path: 'src/react.ts',
      kind: 'file',
      fileType: 'ts',
      classification: 'utility',
      importsCount: 1,
      exportsCount: 2,
      loc: 25,
      symbols: ['create', 'useStore'],
    },
    {
      id: 'file:src/vanilla.ts',
      label: 'vanilla.ts',
      path: 'src/vanilla.ts',
      kind: 'file',
      fileType: 'ts',
      classification: 'utility',
      importsCount: 0,
      exportsCount: 1,
      loc: 40,
      symbols: ['createStore'],
    },
    {
      id: 'file:src/middleware.ts',
      label: 'middleware.ts',
      path: 'src/middleware.ts',
      kind: 'file',
      fileType: 'ts',
      classification: 'utility',
      importsCount: 0,
      exportsCount: 1,
      loc: 15,
      symbols: ['persist'],
    },
    // Distractor files with overlapping keywords ("architecture", "create", "main")
    ...Array.from({ length: 8 }, (_, i) => ({
      id: `file:examples/demo/page${i}.tsx`,
      label: `page${i}.tsx`,
      path: `examples/demo/page${i}.tsx`,
      kind: 'file' as const,
      fileType: 'tsx',
      classification: 'component' as const,
      importsCount: 0,
      exportsCount: 1,
      loc: 30,
      symbols: ['createDemoArchitecture', 'mainExample'],
    })),
  ];

  const edges: CodebaseGraph['edges'] = [
    { id: 'e1', source: 'file:src/index.ts', target: 'file:src/react.ts', type: 'RE_EXPORTS' },
    { id: 'e2', source: 'file:src/react.ts', target: 'file:src/vanilla.ts', type: 'IMPORTS' },
  ];

  const sourceFiles = new Map<string, string>([
    ['src/index.ts', "export * from './react';"],
    ['src/react.ts', "import { createStore } from './vanilla'; export const create = () => createStore();"],
    ['src/vanilla.ts', 'export function createStore() { return {}; }'],
    ['src/middleware.ts', 'export const persist = (fn: any) => fn;'],
  ]);
  for (let i = 0; i < 8; i++) {
    sourceFiles.set(
      `examples/demo/page${i}.tsx`,
      'export function createDemoArchitecture() { return "mainExample"; }'
    );
  }

  return {
    analysisId: 'test-retrieval',
    cacheKey: 'org/generic-state-lib',
    repositoryUrl: 'https://github.com/org/generic-state-lib',
    status: 'completed',
    progress: 100,
    currentStage: 'done',
    stages: [],
    repository: { owner: 'org', name: 'generic-state-lib', branch: 'main', language: 'TypeScript' },
    metrics: { files: nodes.length - 1, edges: edges.length, languages: 2 },
    graph: {
      repository: {
        owner: 'org',
        name: 'generic-state-lib',
        branch: 'main',
        commitSha: 'sha',
        language: 'TypeScript',
      },
      nodes,
      edges,
      statistics: {
        totalFiles: nodes.length - 1,
        analyzedFiles: nodes.length - 1,
        skippedFiles: 0,
        directories: 2,
        dependencies: edges.length,
        detectedLanguages: ['TypeScript', 'TSX'],
      },
    },
    sourceFiles,
    configFiles: { 'package.json': pkgJson },
    aiExplanationCache: new Map(),
    createdAt: Date.now(),
    expiresAt: Date.now() + 60_000,
  };
}

describe('Entry-point-aware Groq context retrieval', () => {
  it('prioritizes package.json entry points over keyword-matching example files for architecture queries', () => {
    const job = createFixtureJob();
    const bundle = retrieveContextForQuestion(
      job,
      'Explain the main architecture and where create is exported.',
      'file:examples/demo/page0.tsx'
    );

    const retrievedPaths = bundle.files.map((f) => f.node.path);
    expect(retrievedPaths).toContain('src/index.ts');
    expect(retrievedPaths).toContain('src/react.ts');
    expect(bundle.packageJsonSummary).toContain('src/react.ts');
  });

  it('prioritizes selected node and direct dependency neighbors for impact questions', () => {
    const job = createFixtureJob();
    const bundle = retrieveContextForQuestion(
      job,
      'What files depend on this module if I change it?',
      'file:src/vanilla.ts'
    );

    const retrievedPaths = bundle.files.map((f) => f.node.path);
    expect(retrievedPaths[0]).toBe('src/vanilla.ts');
    expect(retrievedPaths).toContain('src/react.ts');
  });
});
