import {
  ArchitectureArea,
  EntryPointInfo,
  GraphNode,
  TourStep,
} from '@codeverse/shared';
import { AnalysisJob } from '../analysis/analysis.store.js';
import { detectPackageEntryPoints } from '../assistant/context-retriever.js';
import { detectRepositoryKind } from '../../engine/graph-builder/architecture-classifier.js';

export interface OnboardingBundle {
  repoKind: 'fullstack' | 'frontend' | 'backend' | 'library';
  entryPoints: EntryPointInfo[];
  architectureAreas: ArchitectureArea[];
  explorationRecommendations: string[];
  tourSteps: TourStep[];
  suggestedQuestions: string[];
}

export function buildOnboardingBundle(job: AnalysisJob): OnboardingBundle {
  const graph = job.graph!;
  const fileNodes = graph.nodes.filter((n) => n.kind === 'file');
  const fileByPath = new Map(fileNodes.map((n) => [n.path, n]));

  const hasRoutes = fileNodes.some((n) => n.classification === 'route');
  const hasControllers = fileNodes.some((n) => n.classification === 'controller');
  const hasServices = fileNodes.some((n) => n.classification === 'service');
  const hasModels = fileNodes.some((n) => n.classification === 'model');
  const hasBackend = hasRoutes || hasControllers || hasServices || hasModels;

  const nonExampleComponents = fileNodes.filter(
    (n) =>
      (n.classification === 'component' || n.classification === 'page' || n.classification === 'hook') &&
      !n.path.startsWith('examples/') &&
      !n.path.includes('/examples/')
  );
  const hasFrontend = nonExampleComponents.length > 0;

  const pkgRaw =
    job.configFiles?.['package.json'] ||
    Object.entries(job.configFiles || {}).find(([k]) => k.endsWith('/package.json'))?.[1];

  const repoKind = detectRepositoryKind(fileNodes, pkgRaw);

  let pkgJson: {
    name?: string;
    main?: string;
    module?: string;
    types?: string;
    bin?: string | Record<string, string>;
    exports?: unknown;
  } | null = null;

  if (pkgRaw) {
    try {
      pkgJson = JSON.parse(pkgRaw);
    } catch {
      pkgJson = null;
    }
  }

  // 1. Entry points
  const { entryPaths } = detectPackageEntryPoints(job, fileNodes);
  // Also check monorepo client/server startup files
  for (const candidate of [
    'client/src/main.tsx',
    'client/src/App.tsx',
    'server/src/server.ts',
    'server/src/app.ts',
    'server/src/index.ts',
    'src/App.tsx',
    'src/App.jsx',
  ]) {
    if (fileByPath.has(candidate)) {
      entryPaths.add(candidate);
    }
  }

  const entryPoints: EntryPointInfo[] = [];
  for (const p of Array.from(entryPaths).slice(0, 8)) {
    const node = fileByPath.get(p);
    if (!node) continue;
    const isPkgExport =
      pkgJson &&
      (pkgJson.main?.includes(node.label.replace(/\.(ts|tsx|js|jsx)$/, '')) ||
        JSON.stringify(pkgJson.exports || '').includes(node.label.replace(/\.(ts|tsx|js|jsx)$/, '')));

    entryPoints.push({
      nodeId: node.id,
      path: node.path,
      label: node.label,
      role:
        node.classification !== 'unknown'
          ? node.classification
          : isPkgExport
          ? 'package export'
          : 'entry module',
      evidence: isPkgExport ? 'Referenced in package.json exports/main' : 'Root/src startup convention',
      reason:
        node.exportsCount > 0
          ? `Exports ${node.exportsCount} symbol(s) (${node.symbols.slice(0, 3).join(', ') || 'public API'})`
          : `Initializes or wires ${node.importsCount} module(s)`,
    });
  }

  // Fallback if no standard entry point matched: pick highest in-degree or out-degree file
  if (entryPoints.length === 0 && fileNodes.length > 0) {
    const sorted = [...fileNodes]
      .filter((n) => n.classification !== 'test')
      .sort((a, b) => b.importsCount + b.exportsCount - (a.importsCount + a.exportsCount));
    const top = sorted[0] || fileNodes[0];
    entryPoints.push({
      nodeId: top.id,
      path: top.path,
      label: top.label,
      role: top.classification,
      evidence: 'Highest static import/export connectivity',
      reason: `${top.importsCount} imports, ${top.exportsCount} exports`,
    });
  }

  // 2. Architecture Areas adapted to repoKind
  const architectureAreas: ArchitectureArea[] = [];
  if (repoKind === 'library') {
    const coreFiles = fileNodes.filter(
      (n) =>
        n.path.startsWith('src/') &&
        !n.path.includes('/middleware/') &&
        n.classification !== 'test'
    );
    const middlewareFiles = fileNodes.filter((n) => n.path.includes('/middleware/') || n.label.includes('middleware'));
    const testFiles = fileNodes.filter((n) => n.classification === 'test');
    const exampleFiles = fileNodes.filter((n) => n.path.startsWith('examples/') || n.path.includes('/examples/'));

    if (coreFiles.length > 0) {
      architectureAreas.push({
        id: 'core',
        label: 'Core Package & Bindings',
        count: coreFiles.length,
        description: 'Primary library source modules and public entry exports.',
      });
    }
    if (middlewareFiles.length > 0) {
      architectureAreas.push({
        id: 'middleware',
        label: 'Middleware & Extensions',
        count: middlewareFiles.length,
        description: 'Composable enhancers and plugin modules.',
      });
    }
    if (exampleFiles.length > 0) {
      architectureAreas.push({
        id: 'examples',
        label: 'Examples & Demos',
        count: exampleFiles.length,
        description: 'Sample applications demonstrating library usage.',
      });
    }
    if (testFiles.length > 0) {
      architectureAreas.push({
        id: 'tests',
        label: 'Test Suite',
        count: testFiles.length,
        description: 'Automated unit and type-level tests.',
      });
    }
  } else {
    const countBy = (preds: Array<GraphNode['classification']>) =>
      fileNodes.filter((n) => preds.includes(n.classification)).length;

    const frontendCount = countBy(['component', 'page', 'hook']);
    const routeCount = countBy(['route']);
    const controllerCount = countBy(['controller', 'middleware']);
    const serviceCount = countBy(['service']);
    const modelCount = countBy(['model']);
    const utilCount = countBy(['utility', 'configuration']);

    if (frontendCount > 0) {
      architectureAreas.push({
        id: 'frontend',
        label: 'Frontend UI & Hooks',
        count: frontendCount,
        description: 'UI components, pages, and client hooks.',
      });
    }
    if (routeCount > 0) {
      architectureAreas.push({
        id: 'routes',
        label: 'API Routes',
        count: routeCount,
        description: 'HTTP route definitions and endpoint mappings.',
      });
    }
    if (controllerCount > 0) {
      architectureAreas.push({
        id: 'controllers',
        label: 'Controllers & Middleware',
        count: controllerCount,
        description: 'Request handlers, validation, and auth middleware.',
      });
    }
    if (serviceCount > 0) {
      architectureAreas.push({
        id: 'services',
        label: 'Domain Services',
        count: serviceCount,
        description: 'Core business logic and external integrations.',
      });
    }
    if (modelCount > 0) {
      architectureAreas.push({
        id: 'models',
        label: 'Models & Schemas',
        count: modelCount,
        description: 'Data models, schemas, and persistence helpers.',
      });
    }
    if (utilCount > 0) {
      architectureAreas.push({
        id: 'utilities',
        label: 'Utilities & Config',
        count: utilCount,
        description: 'Shared helpers, clients, and configuration.',
      });
    }
  }

  // 3. Evidence-based Exploration Recommendations (never mention roles with 0 files)
  const routeFiles = fileNodes.filter((n) => n.classification === 'route');
  const controllerFiles = fileNodes.filter((n) => n.classification === 'controller');
  const serviceFiles = fileNodes.filter((n) => n.classification === 'service');
  const modelFiles = fileNodes.filter((n) => n.classification === 'model');

  const explorationRecommendations: string[] = [];
  if (repoKind === 'library') {
    if (entryPoints[0]) {
      explorationRecommendations.push(
        `Start at the primary entry point (${entryPoints[0].path}) to see the public API surface.`
      );
    }
    const coreModule = fileNodes.find(
      (n) => n.path.startsWith('src/') && n.classification !== 'test' && n.path !== entryPoints[0]?.path
    );
    if (coreModule) {
      explorationRecommendations.push(
        `Inspect core implementation modules (e.g. ${coreModule.path}) and trace how public bindings wrap them.`
      );
    }
    const mwFile = fileNodes.find((n) => n.path.includes('/middleware/') && n.classification !== 'test');
    if (mwFile) {
      explorationRecommendations.push(
        `Explore middleware modules (e.g. ${mwFile.path}) to understand extensibility and store enhancers.`
      );
    }
    explorationRecommendations.push(
      'Run Change Impact on a core module to see which bindings and extensions depend on it.'
    );
  } else {
    if (entryPoints[0]) {
      explorationRecommendations.push(
        `Start with an entry point (${entryPoints[0].path}) to see how the application boots.`
      );
    }
    if (routeFiles.length > 0) {
      explorationRecommendations.push(
        `Inspect API route files (e.g. ${routeFiles[0].path}) to discover exposed endpoints.`
      );
    }
    if (controllerFiles.length > 0) {
      explorationRecommendations.push(
        `Follow route handlers into controllers (e.g. ${controllerFiles[0].path}) to see request handling.`
      );
    }
    if (serviceFiles.length > 0) {
      explorationRecommendations.push(
        `Inspect domain services (e.g. ${serviceFiles[0].path}) to understand core business logic.`
      );
    }
    if (modelFiles.length > 0) {
      explorationRecommendations.push(
        `Review models/schemas (e.g. ${modelFiles[0].path}) and run Change Impact to see which modules depend on them.`
      );
    }
    if (nonExampleComponents.length > 0) {
      explorationRecommendations.push(
        `Explore frontend UI components (e.g. ${nonExampleComponents[0].path}) to see user-facing views.`
      );
    }
  }

  // 4. Grounded Architecture Tour Steps
  const tourCandidates: Array<{ node: GraphNode; title: string; explanation: string }> = [];
  const addedTourIds = new Set<string>();

  const pushTour = (node: GraphNode | undefined, title: string, explanation: string) => {
    if (!node || addedTourIds.has(node.id)) return;
    addedTourIds.add(node.id);
    tourCandidates.push({ node, title, explanation });
  };

  if (entryPoints[0]) {
    const n = fileByPath.get(entryPoints[0].path);
    pushTour(
      n,
      'Entry Point',
      `${entryPoints[0].path} serves as an entry point (${entryPoints[0].evidence}).`
    );
  }

  if (repoKind === 'library') {
    const secondEntry = entryPoints[1] ? fileByPath.get(entryPoints[1].path) : undefined;
    pushTour(
      secondEntry,
      'Public Binding',
      `${secondEntry?.path} exposes secondary package bindings (${secondEntry?.exportsCount ?? 0} exports).`
    );
    const mw = fileNodes.find((n) => n.path.includes('/middleware/') && n.classification !== 'test');
    pushTour(
      mw,
      'Middleware / Extension',
      `${mw?.path} extends core behavior via composable middleware.`
    );
  } else {
    const routeNode = fileNodes.find((n) => n.classification === 'route');
    pushTour(
      routeNode,
      'API Route Layer',
      `${routeNode?.path} defines HTTP routes and maps them to handlers.`
    );
    const ctrlNode = fileNodes.find((n) => n.classification === 'controller');
    pushTour(
      ctrlNode,
      'Controller Layer',
      `${ctrlNode?.path} handles incoming requests and delegates to services.`
    );
    const svcNode = fileNodes.find((n) => n.classification === 'service');
    pushTour(
      svcNode,
      'Service Layer',
      `${svcNode?.path} encapsulates core business logic (${svcNode?.importsCount ?? 0} imports).`
    );
    const modelNode = fileNodes.find((n) => n.classification === 'model');
    pushTour(
      modelNode,
      'Data Model Layer',
      `${modelNode?.path} defines data structures or persistence queries.`
    );
    const compNode = nonExampleComponents[0];
    pushTour(
      compNode,
      'Frontend Component',
      `${compNode?.path} renders UI and connects user actions to application logic.`
    );
  }

  const tourSteps: TourStep[] = tourCandidates.slice(0, 6).map((item, idx) => ({
    stepIndex: idx,
    nodeId: item.node.id,
    path: item.node.path,
    label: item.node.label,
    title: item.title,
    explanation: item.explanation,
    role: item.node.classification,
  }));

  // 5. Dynamic Suggested Questions
  const suggestedQuestions: string[] = ['Explain the main architecture.'];
  if (repoKind === 'library') {
    suggestedQuestions.push('What are the main entry points and public exports?');
    if (fileNodes.some((n) => n.path.includes('middleware'))) {
      suggestedQuestions.push('How do the middleware modules work?');
    }
    suggestedQuestions.push('Which core files have the most dependents?');
  } else {
    if (hasRoutes) suggestedQuestions.push('Where are API routes defined?');
    if (fileNodes.some((n) => n.path.toLowerCase().includes('auth'))) {
      suggestedQuestions.push('How does authentication work?');
    }
    if (hasServices) suggestedQuestions.push('What are the main services and what do they depend on?');
    suggestedQuestions.push('What are the main entry points?');
  }

  return {
    repoKind,
    entryPoints,
    architectureAreas,
    explorationRecommendations,
    tourSteps,
    suggestedQuestions: suggestedQuestions.slice(0, 4),
  };
}
