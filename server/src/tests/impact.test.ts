import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { CodebaseGraph } from '@codeverse/shared';
import { createApp } from '../app.js';
import { analysisStore } from '../modules/analysis/analysis.store.js';
import { computeChangeImpact } from '../modules/graph/impact.engine.js';

const app = createApp();

function makeFileNode(id: string, path: string, classification: CodebaseGraph['nodes'][number]['classification'] = 'service') {
  return {
    id,
    label: path.split('/').pop() || path,
    path,
    kind: 'file' as const,
    fileType: 'ts',
    classification,
    importsCount: 1,
    exportsCount: 1,
    loc: 20,
    symbols: [],
  };
}

function buildTestGraph(): CodebaseGraph {
  return {
    repository: {
      owner: 'test',
      name: 'impact-graph',
      branch: 'main',
      commitSha: 'sha-1',
      language: 'TypeScript',
    },
    nodes: [
      {
        id: 'root',
        label: 'impact-graph',
        path: 'test/impact-graph',
        kind: 'root',
        fileType: 'repo',
        classification: 'root',
        importsCount: 0,
        exportsCount: 0,
        loc: 100,
        symbols: [],
      },
      {
        id: 'dir:src',
        label: 'src',
        path: 'src',
        kind: 'directory',
        fileType: 'directory',
        classification: 'directory',
        importsCount: 0,
        exportsCount: 0,
        loc: 0,
        symbols: [],
      },
      makeFileNode('A', 'src/A.ts', 'component'),
      makeFileNode('B', 'src/B.ts', 'route'),
      makeFileNode('C', 'src/C.ts', 'controller'),
      makeFileNode('D', 'src/D.ts', 'model'),
      makeFileNode('E', 'src/E.ts', 'service'),
      makeFileNode('F', 'src/F.ts', 'utility'),
    ],
    edges: [
      // A -> B -> C -> D and E -> C
      { id: 'e1', source: 'A', target: 'B', type: 'IMPORTS', evidence: { filePath: 'src/A.ts', line: 1, description: 'IMPORTS B' } },
      { id: 'e2', source: 'B', target: 'C', type: 'IMPORTS', evidence: { filePath: 'src/B.ts', line: 2, description: 'IMPORTS C' } },
      { id: 'e3', source: 'C', target: 'D', type: 'IMPORTS', evidence: { filePath: 'src/C.ts', line: 3, description: 'IMPORTS D' } },
      { id: 'e4', source: 'E', target: 'C', type: 'RE_EXPORTS', evidence: { filePath: 'src/E.ts', line: 4, description: 'RE_EXPORTS C' } },
      // Shortest-hop test: A also imports D directly, so A must appear in Hop 1 (not Hop 3)
      // Circular test: D -> B (cycle D <- C <- B <- D)
      { id: 'e5', source: 'D', target: 'B', type: 'IMPORTS' },
      // CALLS-only edge: F calls D
      { id: 'e6', source: 'F', target: 'D', type: 'CALLS', evidence: { filePath: 'src/F.ts', line: 10, description: 'Calls D' } },
      // CONTAINS edge (must never be traversed)
      { id: 'e7', source: 'dir:src', target: 'D', type: 'CONTAINS' },
      // Self-loop & dangling edge
      { id: 'e8', source: 'D', target: 'D', type: 'IMPORTS' },
      { id: 'e9', source: 'MISSING', target: 'D', type: 'IMPORTS' },
    ],
    statistics: {
      totalFiles: 6,
      analyzedFiles: 6,
      skippedFiles: 0,
      directories: 1,
      dependencies: 6,
      detectedLanguages: ['TypeScript'],
    },
  };
}

describe('Transitive Change Impact Engine', () => {
  it('computes reverse BFS hops (Hop 1, Hop 2, Hop 3) and handles cycles without infinite loops', () => {
    const graph = buildTestGraph();
    const res = computeChangeImpact(graph, 'D', 3, ['IMPORTS', 'RE_EXPORTS']);

    expect(res.levels.map((l) => l.hop)).toEqual([1, 2, 3]);
    expect(res.levels[0].nodes.map((n) => n.id)).toEqual(['C']);
    expect(res.levels[1].nodes.map((n) => n.id).sort()).toEqual(['B', 'E']);
    expect(res.levels[2].nodes.map((n) => n.id)).toEqual(['A']);
    expect(res.summary.directDependents).toBe(1);
    expect(res.summary.indirectDependents).toBe(3);
    expect(res.summary.totalAffectedFiles).toBe(4);
    expect(res.levels[0].nodes[0].sourceLine).toBe(3);
  });

  it('places multi-path nodes in their shortest-hop group and filters relationship types', () => {
    const graph = buildTestGraph();
    graph.edges.push({ id: 'direct-ad', source: 'A', target: 'D', type: 'IMPORTS' });

    const resDefault = computeChangeImpact(graph, 'D', 3, ['IMPORTS', 'RE_EXPORTS']);
    // A is now Hop 1, NOT duplicated in Hop 3
    expect(resDefault.levels[0].nodes.map((n) => n.id).sort()).toEqual(['A', 'C']);
    expect(resDefault.levels.flatMap((l) => l.nodes).filter((n) => n.id === 'A')).toHaveLength(1);
    // F only CALLS D, so excluded unless CALLS is enabled
    expect(resDefault.levels.flatMap((l) => l.nodes).some((n) => n.id === 'F')).toBe(false);

    const resWithCalls = computeChangeImpact(graph, 'D', 3, ['IMPORTS', 'RE_EXPORTS', 'CALLS']);
    expect(resWithCalls.levels[0].nodes.map((n) => n.id)).toContain('F');
  });

  it('respects maxDepth=1 and handles nodes with no dependents and directory nodes', () => {
    const graph = buildTestGraph();
    const depth1 = computeChangeImpact(graph, 'D', 1, ['IMPORTS', 'RE_EXPORTS']);
    expect(depth1.levels).toHaveLength(1);
    expect(depth1.summary.totalAffectedFiles).toBe(1);

    const noDeps = computeChangeImpact(graph, 'A', 3, ['IMPORTS']);
    expect(noDeps.summary.totalAffectedFiles).toBe(0);
    expect(noDeps.levels).toEqual([]);

    const dirImpact = computeChangeImpact(graph, 'dir:src', 3, ['IMPORTS']);
    expect(dirImpact.summary.totalAffectedFiles).toBe(0);
    expect(dirImpact.limitations.some((l) => l.includes('directory'))).toBe(true);
  });

  it('caps traversal on large graphs at 150 affected nodes', () => {
    const nodes = [makeFileNode('target', 'src/target.ts')];
    const edges: CodebaseGraph['edges'] = [];
    for (let i = 0; i < 180; i++) {
      const id = `dep-${i}`;
      nodes.push(makeFileNode(id, `src/dep-${i}.ts`));
      edges.push({ id: `e-${i}`, source: id, target: 'target', type: 'IMPORTS' });
    }
    const largeGraph: CodebaseGraph = {
      repository: { owner: 'o', name: 'r', branch: 'main', commitSha: 's', language: 'TypeScript' },
      nodes,
      edges,
      statistics: {
        totalFiles: 181,
        analyzedFiles: 181,
        skippedFiles: 0,
        directories: 1,
        dependencies: 180,
        detectedLanguages: ['TypeScript'],
      },
    };
    const res = computeChangeImpact(largeGraph, 'target', 3, ['IMPORTS']);
    expect(res.summary.totalAffectedFiles).toBe(150);
    expect(res.limitations.some((l) => l.includes('capped at 150'))).toBe(true);
  });
});

describe('Change Impact & Onboarding API', () => {
  beforeEach(() => {
    analysisStore.clear();
  });

  it('returns onboarding entry points, tour steps, and computes real change impact on demo repo', async () => {
    const demoRes = await request(app).post('/api/repositories/demo');
    const id = demoRes.body.analysisId;

    const summaryRes = await request(app).get(`/api/analyses/${id}/summary`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.repoKind).toBe('fullstack');
    expect(summaryRes.body.entryPoints.length).toBeGreaterThan(0);
    expect(summaryRes.body.tourSteps.length).toBeGreaterThan(0);
    expect(summaryRes.body.suggestedQuestions.length).toBeGreaterThan(0);

    const impactRes = await request(app)
      .post(`/api/analyses/${id}/impact`)
      .send({
        nodeId: 'file:src/models/user.model.ts',
        maxDepth: 3,
        relationshipTypes: ['IMPORTS', 'RE_EXPORTS', 'DYNAMIC_IMPORTS', 'REQUIRES'],
      });

    expect(impactRes.status).toBe(200);
    expect(impactRes.body.summary.directDependents).toBeGreaterThanOrEqual(1);
    const affectedPaths = impactRes.body.levels.flatMap((l: { nodes: Array<{ path: string }> }) =>
      l.nodes.map((n) => n.path)
    );
    expect(affectedPaths).toContain('src/services/auth.service.ts');
    expect(affectedPaths).toContain('src/controllers/auth.controller.ts');
  });

  it('validates invalid nodeId, invalid depth, unknown analysisId, and invalid relationship filters', async () => {
    const demoRes = await request(app).post('/api/repositories/demo');
    const id = demoRes.body.analysisId;

    const badNode = await request(app)
      .post(`/api/analyses/${id}/impact`)
      .send({ nodeId: 'file:does-not-exist.ts', maxDepth: 3 });
    expect(badNode.status).toBe(404);

    const badDepth = await request(app)
      .post(`/api/analyses/${id}/impact`)
      .send({ nodeId: 'file:src/models/user.model.ts', maxDepth: 99 });
    expect(badDepth.status).toBe(400);

    const badRel = await request(app)
      .post(`/api/analyses/${id}/impact`)
      .send({
        nodeId: 'file:src/models/user.model.ts',
        relationshipTypes: ['NOT_A_REL'],
      });
    expect(badRel.status).toBe(400);

    const unknownAnalysis = await request(app)
      .post('/api/analyses/expired-id/impact')
      .send({ nodeId: 'file:src/models/user.model.ts' });
    expect(unknownAnalysis.status).toBe(404);
  });
});
