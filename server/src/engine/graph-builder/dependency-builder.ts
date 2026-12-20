import { GraphEdge } from '@codeverse/shared';
import { ParsedFileResult } from '../parser/ast-parser.js';
import { ModuleResolver } from '../resolver/module-resolver.js';

export interface ResolvedImportRecord {
  specifier: string;
  resolvedNodeId?: string;
  resolvedPath?: string;
  type: 'IMPORTS' | 'RE_EXPORTS' | 'DYNAMIC_IMPORTS' | 'REQUIRES';
  line: number;
  isExternal: boolean;
}

export interface DependencyBuildResult {
  edges: GraphEdge[];
  resolvedImportsByFile: Map<string, ResolvedImportRecord[]>;
}

export function buildDependencies(
  parsedFiles: ParsedFileResult[],
  resolver: ModuleResolver
): DependencyBuildResult {
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();
  const resolvedImportsByFile = new Map<string, ResolvedImportRecord[]>();
  const parsedByPath = new Map(parsedFiles.map((f) => [f.path, f]));

  const addEdge = (edge: GraphEdge) => {
    const key = `${edge.source}|${edge.target}|${edge.type}`;
    if (!edgeKeys.has(key)) {
      edgeKeys.add(key);
      edges.push(edge);
    }
  };

  for (const file of parsedFiles) {
    const sourceId = `file:${file.path}`;
    const importRecords: ResolvedImportRecord[] = [];
    const importedAliasToTarget = new Map<string, string>();
    const importedSymbolToTarget = new Map<string, string>();

    for (const imp of file.imports) {
      const targetPath = resolver.resolve(file.path, imp.specifier);
      if (targetPath && targetPath !== file.path) {
        const targetId = `file:${targetPath}`;
        importRecords.push({
          specifier: imp.specifier,
          resolvedNodeId: targetId,
          resolvedPath: targetPath,
          type: imp.type,
          line: imp.line,
          isExternal: false,
        });

        if (imp.localAlias) {
          importedAliasToTarget.set(imp.localAlias, targetPath);
        }
        for (const sym of imp.importedNames) {
          if (sym !== '*' && sym !== 'default') {
            importedSymbolToTarget.set(sym, targetPath);
          }
        }

        addEdge({
          id: `dep:${sourceId}->${targetId}:${imp.type}:${imp.line}`,
          source: sourceId,
          target: targetId,
          type: imp.type,
          confidence: 'high',
          evidence: {
            filePath: file.path,
            line: imp.line,
            column: imp.column,
            description: `${imp.type} "${imp.specifier}"`,
          },
        });
      } else {
        importRecords.push({
          specifier: imp.specifier,
          type: imp.type,
          line: imp.line,
          isExternal: true,
        });
      }
    }

    // Express route -> handler resolution (only when statically identifiable)
    for (const route of file.routes) {
      let targetPath: string | undefined;
      if (route.handlerObject && importedAliasToTarget.has(route.handlerObject)) {
        targetPath = importedAliasToTarget.get(route.handlerObject);
      } else if (importedSymbolToTarget.has(route.handlerName)) {
        targetPath = importedSymbolToTarget.get(route.handlerName);
      } else if (route.handlerObject && importedSymbolToTarget.has(route.handlerObject)) {
        targetPath = importedSymbolToTarget.get(route.handlerObject);
      }

      if (targetPath && parsedByPath.has(targetPath)) {
        const targetId = `file:${targetPath}`;
        addEdge({
          id: `route:${sourceId}->${targetId}:${route.method}:${route.routePath}:${route.line}`,
          source: sourceId,
          target: targetId,
          type: 'ROUTE_USES',
          confidence: 'high',
          evidence: {
            filePath: file.path,
            line: route.line,
            description: `${route.method} ${route.routePath} → ${
              route.handlerObject ? `${route.handlerObject}.${route.handlerName}` : route.handlerName
            }`,
          },
        });
      }
    }

    // Statically identifiable cross-file CALLS
    for (const call of file.calls) {
      let targetPath: string | undefined;
      if (call.calleeObject && importedAliasToTarget.has(call.calleeObject)) {
        targetPath = importedAliasToTarget.get(call.calleeObject);
      } else if (call.calleeObject && importedSymbolToTarget.has(call.calleeObject)) {
        targetPath = importedSymbolToTarget.get(call.calleeObject);
      } else if (!call.calleeObject && importedSymbolToTarget.has(call.calleeName)) {
        targetPath = importedSymbolToTarget.get(call.calleeName);
      }

      if (targetPath && targetPath !== file.path && parsedByPath.has(targetPath)) {
        const targetId = `file:${targetPath}`;
        addEdge({
          id: `call:${sourceId}->${targetId}:${call.calleeName}:${call.line}`,
          source: sourceId,
          target: targetId,
          type: 'CALLS',
          confidence: 'medium',
          evidence: {
            filePath: file.path,
            line: call.line,
            column: call.column,
            description: `Calls ${
              call.calleeObject ? `${call.calleeObject}.${call.calleeName}()` : `${call.calleeName}()`
            }`,
          },
        });
      }
    }

    resolvedImportsByFile.set(file.path, importRecords);
  }

  return {
    edges,
    resolvedImportsByFile,
  };
}
