import { NodeClassification } from '@codeverse/shared';

export type RepositoryKind = 'fullstack' | 'frontend' | 'backend' | 'library';

export interface ClassifiableFile {
  path: string;
  classification: NodeClassification;
}

export function detectRepositoryKind(
  files: ClassifiableFile[],
  packageJsonRaw?: string
): RepositoryKind {
  const hasRoutes = files.some((n) => n.classification === 'route');
  const hasControllers = files.some((n) => n.classification === 'controller');
  const hasServices = files.some((n) => n.classification === 'service');
  const hasModels = files.some((n) => n.classification === 'model');
  const hasServerDir = files.some((n) => {
    const lower = n.path.toLowerCase();
    return lower.startsWith('server/') || lower.includes('/server/') || lower.startsWith('backend/');
  });
  const hasBackend = hasRoutes || hasControllers || hasServices || hasModels || hasServerDir;

  const nonExampleComponents = files.filter((n) => {
    const lower = n.path.toLowerCase();
    return (
      (n.classification === 'component' || n.classification === 'page' || n.classification === 'hook') &&
      !lower.startsWith('examples/') &&
      !lower.includes('/examples/')
    );
  });
  const hasFrontend = nonExampleComponents.length > 0;

  let hasPkgExports = false;
  if (packageJsonRaw) {
    try {
      const pkg = JSON.parse(packageJsonRaw) as {
        main?: string;
        module?: string;
        bin?: unknown;
        exports?: unknown;
      };
      hasPkgExports = Boolean(pkg.exports || pkg.main || pkg.module || pkg.bin);
    } catch {
      hasPkgExports = false;
    }
  }

  if (hasBackend && hasFrontend) return 'fullstack';
  if (hasBackend) return 'backend';
  if (hasPkgExports && !hasBackend) return 'library';
  if (hasFrontend) return 'frontend';
  return 'library';
}

export function inferClusterForRepo(
  repoKind: RepositoryKind,
  classification: NodeClassification,
  filePath: string
): string {
  const lower = filePath.toLowerCase();

  if (repoKind === 'library') {
    if (classification === 'component' || classification === 'page' || classification === 'hook') {
      return 'frontend';
    }
    // In a library (e.g. state-management middleware), middleware belongs to utilities/core, NEVER backend
    return 'utilities';
  }

  if (classification === 'component' || classification === 'page' || classification === 'hook') {
    return 'frontend';
  }
  if (classification === 'model') {
    return 'database';
  }
  if (
    classification === 'route' ||
    classification === 'controller' ||
    classification === 'service' ||
    classification === 'middleware'
  ) {
    return 'backend';
  }
  if (lower.includes('client/') || lower.includes('frontend/') || lower.includes('components/')) {
    return 'frontend';
  }
  if (lower.includes('server/') || lower.includes('backend/') || lower.includes('api/')) {
    return 'backend';
  }
  if (lower.includes('db/') || lower.includes('prisma/') || lower.includes('models/')) {
    return 'database';
  }
  return 'utilities';
}
