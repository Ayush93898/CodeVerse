import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from '../pages/LandingPage';
import { LeftExplorerSidebar } from '../components/explorer/LeftExplorerSidebar';
import { RepositoryOverviewPanel } from '../components/explorer/RepositoryOverviewPanel';
import { ArchitectureTourBar } from '../components/explorer/ArchitectureTourBar';
import { ChangeImpactPanel } from '../components/explorer/ChangeImpactPanel';
import { MobileInspectorSheet } from '../components/explorer/MobileInspectorSheet';
import { MarkdownText, sanitizeIncompleteInlineMarkdown } from '../components/common/MarkdownText';
import { groupDependenciesByNode } from '../components/explorer/NodeInspectorPanel';
import { computeFramedCameraPosition } from '../three/CameraController';
import { computeClampedLabelScale } from '../three/NodeRenderer';
import { prioritizeAndBudgetEdges } from '../three/EdgeRenderer';
import { computeDeterministicLayout } from '../three/layoutEngine';
import { useExplorerStore } from '../store/explorerStore';
import { api } from '../services/api';
import { CodebaseGraph, SummaryResponse } from '@codeverse/shared';

describe('LandingPage', () => {
  it('renders headline, URL input, and validates invalid GitHub URLs', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/See how your code connects\./i);

    const input = screen.getAllByLabelText(/GitHub Repository URL/i)[0];
    fireEvent.change(input, { target: { value: 'https://invalid-site.com/foo/bar' } });

    const submitBtn = screen.getAllByRole('button', { name: /Launch Analysis/i })[0];
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/Enter a valid public GitHub URL/i)
    ).toBeInTheDocument();
  });
});

describe('LeftExplorerSidebar', () => {
  const sampleGraph: CodebaseGraph = {
    repository: {
      owner: 'orbit-labs',
      name: 'commerce-platform',
      branch: 'main',
      commitSha: 'abc',
      language: 'TypeScript',
    },
    nodes: [
      {
        id: 'root',
        label: 'commerce-platform',
        path: 'orbit-labs/commerce-platform',
        kind: 'root',
        fileType: 'repo',
        classification: 'root',
        importsCount: 0,
        exportsCount: 0,
        loc: 100,
        symbols: [],
      },
      {
        id: 'file:src/services/auth.service.ts',
        label: 'auth.service.ts',
        path: 'src/services/auth.service.ts',
        kind: 'file',
        fileType: 'ts',
        classification: 'service',
        importsCount: 1,
        exportsCount: 1,
        loc: 50,
        symbols: ['loginUser()'],
        cluster: 'backend',
      },
      {
        id: 'file:src/components/LoginForm.tsx',
        label: 'LoginForm.tsx',
        path: 'src/components/LoginForm.tsx',
        kind: 'file',
        fileType: 'tsx',
        classification: 'component',
        importsCount: 1,
        exportsCount: 1,
        loc: 50,
        symbols: ['LoginForm()'],
        cluster: 'frontend',
      },
    ],
    edges: [],
    statistics: {
      totalFiles: 2,
      analyzedFiles: 2,
      skippedFiles: 0,
      directories: 2,
      dependencies: 0,
      detectedLanguages: ['TypeScript', 'TSX'],
      clusterCounts: { frontend: 1, backend: 1, database: 0, utilities: 0 },
    },
  };

  it('filters nodes by search query and classification chip', () => {
    useExplorerStore.getState().setAnalysisData('test-id', sampleGraph, [], 'Static');
    render(<LeftExplorerSidebar graph={sampleGraph} />);

    expect(screen.getByText('auth.service.ts')).toBeInTheDocument();
    expect(screen.getByText('LoginForm.tsx')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search files or modules/i);
    fireEvent.change(searchInput, { target: { value: 'LoginForm' } });

    expect(screen.queryByText('auth.service.ts')).not.toBeInTheDocument();
    expect(screen.getByText('LoginForm.tsx')).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Services' }));
    expect(screen.getByText('auth.service.ts')).toBeInTheDocument();
    expect(screen.queryByText('LoginForm.tsx')).not.toBeInTheDocument();
  });
});

describe('MarkdownText', () => {
  it('renders fenced code blocks, tables, and safe links without raw markdown', () => {
    const md = [
      '### Summary',
      '',
      '| Role | File |',
      '|------|------|',
      '| Service | `auth.service.ts` |',
      '',
      '```ts',
      'export const ok = true;',
      '```',
      '',
      '---',
      '',
      '***',
      '',
      'See [docs](https://example.com) and [bad](javascript:alert(1)).',
    ].join('\n');

    const { container } = render(<MarkdownText text={md} />);
    expect(screen.getByText('Summary')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Service')).toBeInTheDocument();
    expect(screen.getByText('ts')).toBeInTheDocument();
    expect(screen.getByText('export const ok = true;')).toBeInTheDocument();
    expect(container.querySelectorAll('hr')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'docs' })).toHaveAttribute('href', 'https://example.com');
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
  });
});

describe('groupDependenciesByNode', () => {
  it('groups multiple relationship types to the same target and keeps distinct targets separate', () => {
    const grouped = groupDependenciesByNode([
      {
        nodeId: 'file:src/models/user.model.ts',
        label: 'user.model.ts',
        path: 'src/models/user.model.ts',
        classification: 'model',
        type: 'IMPORTS',
        line: 1,
      },
      {
        nodeId: 'file:src/models/user.model.ts',
        label: 'user.model.ts',
        path: 'src/models/user.model.ts',
        classification: 'model',
        type: 'CALLS',
        line: 5,
      },
      {
        nodeId: 'file:src/models/order.model.ts',
        label: 'order.model.ts',
        path: 'src/models/order.model.ts',
        classification: 'model',
        type: 'IMPORTS',
        line: 2,
      },
    ]);

    expect(grouped).toHaveLength(2);
    expect(grouped[0].types).toEqual(['IMPORTS', 'CALLS']);
    expect(grouped[0].lines).toEqual([1, 5]);
    expect(grouped[1].label).toBe('order.model.ts');
    expect(groupDependenciesByNode([])).toEqual([]);
  });
});

describe('computeFramedCameraPosition', () => {
  it('frames central, edge, and narrow-aspect targets at bounded viewing distance', () => {
    const center = computeFramedCameraPosition([0, 0, 0], [0, 16, 36], 50, 1.6);
    expect(center[1]).toBeGreaterThan(0);

    const edge = computeFramedCameraPosition([20, 3, -18], [0, 16, 36], 50, 1.6);
    const dist = Math.hypot(edge[0] - 20, edge[1] - 3, edge[2] + 18);
    expect(dist).toBeGreaterThanOrEqual(11);
    expect(dist).toBeLessThanOrEqual(28.1);

    const narrow = computeFramedCameraPosition([15, 0, 15], [0, 16, 36], 50, 0.75);
    const narrowDist = Math.hypot(narrow[0] - 15, narrow[1], narrow[2] - 15);
    expect(narrowDist).toBeGreaterThan(dist);
  });
});

describe('Phase 2 Onboarding, Architecture Tour, Impact Panel & Mobile Sheet', () => {
  const phase2Graph: CodebaseGraph = {
    repository: {
      owner: 'orbit-labs',
      name: 'commerce-platform',
      branch: 'main',
      commitSha: 'abcdef123456',
      language: 'TypeScript',
    },
    nodes: [
      {
        id: 'file:src/services/auth.service.ts',
        label: 'auth.service.ts',
        path: 'src/services/auth.service.ts',
        kind: 'file',
        fileType: 'ts',
        classification: 'service',
        importsCount: 1,
        exportsCount: 1,
        loc: 45,
        symbols: ['loginUser()'],
      },
      {
        id: 'file:src/controllers/auth.controller.ts',
        label: 'auth.controller.ts',
        path: 'src/controllers/auth.controller.ts',
        kind: 'file',
        fileType: 'ts',
        classification: 'controller',
        importsCount: 1,
        exportsCount: 1,
        loc: 30,
        symbols: ['authController'],
      },
    ],
    edges: [],
    statistics: {
      totalFiles: 2,
      analyzedFiles: 2,
      skippedFiles: 0,
      directories: 2,
      dependencies: 1,
      detectedLanguages: ['TypeScript'],
    },
  };

  const phase2Summary: SummaryResponse = {
    analysisId: 'a-1',
    repository: phase2Graph.repository,
    statistics: phase2Graph.statistics,
    overview: 'Modular commerce backend.',
    overviewGeneratedByAi: false,
    repoKind: 'backend',
    entryPoints: [
      {
        nodeId: 'file:src/services/auth.service.ts',
        path: 'src/services/auth.service.ts',
        label: 'auth.service.ts',
        role: 'service',
        evidence: 'Root startup',
        reason: 'Exports loginUser()',
      },
    ],
    architectureAreas: [
      { id: 'services', label: 'Domain Services', count: 1, description: 'Core logic.' },
    ],
    explorationRecommendations: ['Start at auth.service.ts'],
    tourSteps: [
      {
        stepIndex: 0,
        nodeId: 'file:src/services/auth.service.ts',
        path: 'src/services/auth.service.ts',
        label: 'auth.service.ts',
        title: 'Service Layer',
        explanation: 'Handles auth.',
        role: 'service',
      },
      {
        stepIndex: 1,
        nodeId: 'file:src/controllers/auth.controller.ts',
        path: 'src/controllers/auth.controller.ts',
        label: 'auth.controller.ts',
        title: 'Controller Layer',
        explanation: 'Handles HTTP.',
        role: 'controller',
      },
    ],
    suggestedQuestions: ['Explain the main architecture.'],
  };

  it('renders RepositoryOverviewPanel and navigates ArchitectureTourBar', () => {
    useExplorerStore
      .getState()
      .setAnalysisData('a-1', phase2Graph, [], 'Static', phase2Summary);

    render(
      <>
        <RepositoryOverviewPanel />
        <ArchitectureTourBar />
      </>
    );

    expect(screen.getByText('Modular commerce backend.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Architecture Tour/i }));

    expect(screen.getByRole('region', { name: /Guided Architecture Tour/i })).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next tour step/i }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(useExplorerStore.getState().selectedNodeId).toBe(
      'file:src/controllers/auth.controller.ts'
    );
  });

  it('runs ChangeImpactPanel and handles hop depth & AI errors gracefully', async () => {
    useExplorerStore
      .getState()
      .setAnalysisData('a-1', phase2Graph, [], 'Static', phase2Summary);

    const impactSpy = vi.spyOn(api, 'computeImpact').mockResolvedValue({
      selectedNode: {
        id: 'file:src/services/auth.service.ts',
        label: 'auth.service.ts',
        path: 'src/services/auth.service.ts',
        classification: 'service',
      },
      summary: {
        directDependents: 1,
        indirectDependents: 0,
        totalAffectedFiles: 1,
        maxDepth: 3,
      },
      levels: [
        {
          hop: 1,
          nodes: [
            {
              id: 'file:src/controllers/auth.controller.ts',
              label: 'auth.controller.ts',
              path: 'src/controllers/auth.controller.ts',
              classification: 'controller',
              hop: 1,
              relationshipType: 'IMPORTS',
              parentNodeId: 'file:src/services/auth.service.ts',
              parentPath: 'src/services/auth.service.ts',
              sourceFile: 'src/controllers/auth.controller.ts',
              sourceLine: 1,
              evidenceDescription: 'IMPORTS auth.service',
            },
          ],
        },
      ],
      paths: [],
      limitations: ['Static analysis only.'],
    });

    const explainSpy = vi
      .spyOn(api, 'explainImpact')
      .mockRejectedValue(new Error('Groq unavailable'));

    render(<ChangeImpactPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Analyze Impact/i }));

    await waitFor(() => {
      expect(screen.getByText('src/controllers/auth.controller.ts')).toBeInTheDocument();
    });
    expect(impactSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Explain Impact/i }));
    await waitFor(() => {
      expect(screen.getByText(/Unable to explain change impact/i)).toBeInTheDocument();
    });
    explainSpy.mockRestore();
    impactSpy.mockRestore();
  });

  it('switches MobileInspectorSheet tabs cleanly', () => {
    useExplorerStore
      .getState()
      .setAnalysisData('a-1', phase2Graph, [], 'Static', phase2Summary);
    useExplorerStore.getState().setFileDetails({
      node: phase2Graph.nodes[0],
      sourceCode: 'export function loginUser() {}',
      imports: [],
      exports: [],
      incomingDependencies: [],
      outgoingDependencies: [],
    });

    render(<MobileInspectorSheet onOpenAi={() => { }} />);
    fireEvent.click(screen.getByRole('tab', { name: /source/i }));
    expect(screen.getByText('export function loginUser() {}')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /deps/i }));
    expect(screen.getByText(/Incoming \(0\)/i)).toBeInTheDocument();
  });

  it('clamps 3D label scale cleanly across near and far camera distances', () => {
    expect(computeClampedLabelScale(2)).toBe(1.12);
    expect(computeClampedLabelScale(6)).toBe(1.12);
    expect(computeClampedLabelScale(22)).toBe(1);
    expect(computeClampedLabelScale(80)).toBe(0.72);
  });

  it('sanitizes truncated trailing Markdown delimiters without breaking valid inline code', () => {
    expect(sanitizeIncompleteInlineMarkdown('These symbols are **not')).toBe(
      'These symbols are not'
    );
    expect(sanitizeIncompleteInlineMarkdown('Call `createStore')).toBe('Call createStore');
    const { container } = render(
      <MarkdownText text={'These symbols are **not\n\nValid `code` and **bold**.'} />
    );
    expect(container.textContent).not.toContain('**not');
    expect(container.textContent).toContain('These symbols are not');
    expect(container.querySelector('strong')).toHaveTextContent('bold');
  });

  it('dismisses mobile landing navigation drawer on backdrop click and Escape key', async () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    const toggleBtn = screen.getByRole('button', { name: /Toggle navigation menu/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: /Mobile navigation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('mobile-nav-backdrop'));
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Mobile navigation/i })).not.toBeInTheDocument();
    });

    fireEvent.click(toggleBtn);
    expect(screen.getByRole('dialog', { name: /Mobile navigation/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('prioritizes selected, flow, and dependency edges ahead of CONTAINS when over 260-edge budget', () => {
    const visibleIds = new Set(['n1', 'n2', 'n3', 'n4']);
    const edges = [
      ...Array.from({ length: 270 }, (_, i) => ({
        id: `c-${i}`,
        source: 'n2',
        target: 'n4',
        type: 'CONTAINS' as const,
      })),
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `imp-${i}`,
        source: 'n3',
        target: 'n4',
        type: 'IMPORTS' as const,
      })),
      { id: 'sel-1', source: 'n1', target: 'n4', type: 'CALLS' as const },
      { id: 'flow-1', source: 'n2', target: 'n3', type: 'IMPORTS' as const },
    ];

    const res = prioritizeAndBudgetEdges(edges, visibleIds, 'n1', new Set(['n2->n3']), 260);
    const ids = res.selected.map((e) => e.id);
    expect(ids).toContain('sel-1');
    expect(ids).toContain('flow-1');
    expect(ids.filter((id) => id.startsWith('imp-')).length).toBe(20);
    expect(res.hiddenCount).toBe(30);
  });

  it('identifies genuinely isolated files (ignoring CONTAINS) in deterministic layout', () => {
    const g: CodebaseGraph = {
      repository: { owner: 'a', name: 'b', branch: 'main', commitSha: '123', language: 'TS' },
      nodes: [
        { id: 'root', label: 'b', path: 'a/b', kind: 'root', fileType: 'repo', classification: 'root', importsCount: 0, exportsCount: 0, loc: 0, symbols: [] },
        { id: 'dir:src', label: 'src', path: 'src', kind: 'directory', fileType: 'dir', classification: 'directory', importsCount: 0, exportsCount: 0, loc: 0, symbols: [], cluster: 'frontend' },
        { id: 'file:src/a.ts', label: 'a.ts', path: 'src/a.ts', kind: 'file', fileType: 'ts', classification: 'component', importsCount: 1, exportsCount: 0, loc: 10, symbols: [], cluster: 'frontend' },
        { id: 'file:src/b.ts', label: 'b.ts', path: 'src/b.ts', kind: 'file', fileType: 'ts', classification: 'component', importsCount: 0, exportsCount: 1, loc: 10, symbols: [], cluster: 'frontend' },
        { id: 'file:vite.config.ts', label: 'vite.config.ts', path: 'vite.config.ts', kind: 'file', fileType: 'ts', classification: 'configuration', importsCount: 0, exportsCount: 1, loc: 10, symbols: [], cluster: 'utilities' },
      ],
      edges: [
        { id: 'e1', source: 'root', target: 'file:vite.config.ts', type: 'CONTAINS' },
        { id: 'e2', source: 'file:src/a.ts', target: 'file:src/b.ts', type: 'IMPORTS' },
      ],
      statistics: { totalFiles: 3, analyzedFiles: 3, skippedFiles: 0, directories: 1, dependencies: 1, detectedLanguages: ['TS'] },
    };

    const layout = computeDeterministicLayout(g);
    expect(layout.isolatedNodeIds.has('file:vite.config.ts')).toBe(true);
    expect(layout.isolatedNodeIds.has('file:src/a.ts')).toBe(false);
    expect(layout.isolatedNodeIds.has('file:src/b.ts')).toBe(false);
    expect(layout.clusterCenters.has('isolated')).toBe(true);
  });
});
