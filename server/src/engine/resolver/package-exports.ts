export interface PackageExportResolution {
  packageName?: string;
  subpathToSource: Map<string, string>;
  wildcardMappings: Array<{ subpathPrefix: string; targetPrefix: string }>;
  allEntryPaths: string[];
  packageJsonSummary?: string;
}

const PREFERRED_CONDITION_KEYS = [
  'import',
  'module',
  'default',
  'node',
  'browser',
  'require',
  'types',
];

export function resolveExportTargetToSource(
  target: string,
  fileSet: Set<string>
): string | null {
  const clean = target.replace(/^\.\//, '');
  if (fileSet.has(clean)) return clean;

  // Map common build output prefixes (dist/, esm/, cjs/, lib/, build/) back to src/ or root
  const withoutDist = clean
    .replace(/^(dist|build|esm|cjs|lib)\/(esm|cjs|mjs|types)?\/?/, 'src/')
    .replace(/^(dist|build|esm|cjs|lib)\//, 'src/')
    .replace(/\.(d\.ts|d\.mts|d\.cts|mjs|cjs|js)$/, '');
  const stem = clean.replace(/\.(d\.ts|d\.mts|d\.cts|mjs|cjs|js)$/, '');

  const candidates = [
    `${stem}.ts`,
    `${stem}.tsx`,
    `${stem}.js`,
    `${stem}.jsx`,
    `${stem}/index.ts`,
    `${stem}/index.tsx`,
    `${stem}/index.js`,
    `${withoutDist}.ts`,
    `${withoutDist}.tsx`,
    `${withoutDist}.js`,
    `${withoutDist}.jsx`,
    `${withoutDist}/index.ts`,
    `${withoutDist}/index.tsx`,
  ];

  for (const cand of candidates) {
    if (fileSet.has(cand)) return cand;
  }

  // Fallback: match by relative subpath after build folder (e.g. dist/middleware/persist.js -> src/middleware/persist.ts)
  const strippedBuild = clean
    .replace(/^(dist|build|esm|cjs|lib)\/(esm|cjs|mjs|types)?\/?/, '')
    .replace(/^(dist|build|esm|cjs|lib)\//, '')
    .replace(/\.(d\.ts|d\.mts|d\.cts|mjs|cjs|js)$/, '');

  for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
    if (fileSet.has(`src/${strippedBuild}${ext}`)) return `src/${strippedBuild}${ext}`;
    if (fileSet.has(`${strippedBuild}${ext}`)) return `${strippedBuild}${ext}`;
  }
  for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
    if (fileSet.has(`src/${strippedBuild}/index${ext}`)) {
      return `src/${strippedBuild}/index${ext}`;
    }
  }

  return null;
}

function extractTargetStringsOrdered(value: unknown, out: string[]) {
  if (typeof value === 'string') {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      extractTargetStringsOrdered(item, out);
    }
    return;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of PREFERRED_CONDITION_KEYS) {
      if (key in obj) {
        extractTargetStringsOrdered(obj[key], out);
      }
    }
    for (const [key, val] of Object.entries(obj)) {
      if (!PREFERRED_CONDITION_KEYS.includes(key)) {
        extractTargetStringsOrdered(val, out);
      }
    }
  }
}

export function extractPackageExportMap(
  packageJsonRaw: string | undefined,
  fileSet: Set<string>
): PackageExportResolution {
  const subpathToSource = new Map<string, string>();
  const wildcardMappings: Array<{ subpathPrefix: string; targetPrefix: string }> = [];

  if (!packageJsonRaw) {
    return { subpathToSource, wildcardMappings, allEntryPaths: [] };
  }

  let pkg: {
    name?: string;
    main?: string;
    module?: string;
    types?: string;
    bin?: string | Record<string, string>;
    exports?: unknown;
    scripts?: Record<string, string>;
  };

  try {
    pkg = JSON.parse(packageJsonRaw);
  } catch {
    return { subpathToSource, wildcardMappings, allEntryPaths: [] };
  }

  const packageName = typeof pkg.name === 'string' ? pkg.name.trim() : undefined;

  const tryRegister = (subpath: string, value: unknown) => {
    const targets: string[] = [];
    extractTargetStringsOrdered(value, targets);

    for (const target of targets) {
      if (subpath.includes('*') && target.includes('*')) {
        const subPrefix = subpath.split('*')[0];
        const tgtPrefix = target.split('*')[0].replace(/^\.\//, '');
        wildcardMappings.push({ subpathPrefix: subPrefix, targetPrefix: tgtPrefix });
        continue;
      }
      const mapped = resolveExportTargetToSource(target, fileSet);
      if (mapped && !subpathToSource.has(subpath)) {
        subpathToSource.set(subpath, mapped);
        break;
      }
    }
  };

  if (pkg.exports !== undefined) {
    if (typeof pkg.exports === 'string' || Array.isArray(pkg.exports)) {
      tryRegister('.', pkg.exports);
    } else if (pkg.exports && typeof pkg.exports === 'object') {
      const entries = Object.entries(pkg.exports as Record<string, unknown>);
      const isSubpathMap = entries.some(([k]) => k.startsWith('.'));
      if (isSubpathMap) {
        for (const [subpath, val] of entries) {
          if (subpath === './package.json') continue;
          tryRegister(subpath, val);
        }
      } else {
        // Conditional exports object at root (e.g. { import: "...", require: "..." })
        tryRegister('.', pkg.exports);
      }
    }
  }

  if (pkg.module && !subpathToSource.has('.')) {
    tryRegister('.', pkg.module);
  }
  if (pkg.main && !subpathToSource.has('.')) {
    tryRegister('.', pkg.main);
  }
  if (pkg.types && !subpathToSource.has('.')) {
    tryRegister('.', pkg.types);
  }

  if (typeof pkg.bin === 'string') {
    tryRegister('./bin', pkg.bin);
  } else if (pkg.bin && typeof pkg.bin === 'object') {
    for (const [binName, binTarget] of Object.entries(pkg.bin)) {
      tryRegister(`./bin/${binName}`, binTarget);
    }
  }

  const allEntryPaths = Array.from(new Set(subpathToSource.values()));
  const exportKeys =
    pkg.exports && typeof pkg.exports === 'object' && !Array.isArray(pkg.exports)
      ? Object.keys(pkg.exports).slice(0, 12).join(', ')
      : undefined;
  const scriptKeys = pkg.scripts ? Object.keys(pkg.scripts).slice(0, 8).join(', ') : undefined;

  const packageJsonSummary = [
    packageName ? `Package name: ${packageName}` : '',
    pkg.main ? `main: ${pkg.main}` : '',
    pkg.module ? `module: ${pkg.module}` : '',
    exportKeys ? `exports keys: ${exportKeys}` : '',
    scriptKeys ? `scripts: ${scriptKeys}` : '',
    allEntryPaths.length > 0 ? `Resolved source entry points: ${allEntryPaths.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  return {
    packageName,
    subpathToSource,
    wildcardMappings,
    allEntryPaths,
    packageJsonSummary: packageJsonSummary || undefined,
  };
}
