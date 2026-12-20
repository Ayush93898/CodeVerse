import ts from 'typescript';
import { NodeClassification } from '@codeverse/shared';
import { getFileExtension } from '../scanner/file-filter.js';
import { extractImports, ExtractedImport } from './import-extractor.js';
import { extractExports, ExtractedExport } from './export-extractor.js';
import { extractSymbols, ExtractedRoute } from './symbol-extractor.js';
import { extractCalls, ExtractedCall } from './call-extractor.js';

export interface ParsedFileResult {
  path: string;
  fileName: string;
  fileType: string;
  loc: number;
  classification: NodeClassification;
  imports: ExtractedImport[];
  exports: ExtractedExport[];
  symbols: string[];
  routes: ExtractedRoute[];
  calls: ExtractedCall[];
  parseError?: string;
}

function getScriptKind(ext: string): ts.ScriptKind {
  switch (ext) {
    case '.ts':
      return ts.ScriptKind.TS;
    case '.tsx':
      return ts.ScriptKind.TSX;
    case '.jsx':
      return ts.ScriptKind.JSX;
    case '.js':
    case '.mjs':
    case '.cjs':
    default:
      return ts.ScriptKind.JS;
  }
}

export function classifyFile(
  filePath: string,
  exports: ExtractedExport[],
  routes: ExtractedRoute[],
  content: string
): NodeClassification {
  const lower = filePath.toLowerCase();
  const fileName = lower.split('/').pop() || lower;

  if (
    lower.includes('.test.') ||
    lower.includes('.spec.') ||
    lower.includes('/__tests__/') ||
    lower.startsWith('tests/') ||
    lower.includes('/tests/')
  ) {
    return 'test';
  }
  if (
    fileName.includes('config') ||
    fileName === 'env.ts' ||
    fileName === 'env.js' ||
    lower.includes('/config/')
  ) {
    return 'configuration';
  }
  if (routes.length > 0 || lower.includes('/routes/') || fileName.includes('.route')) {
    return 'route';
  }
  if (lower.includes('/controllers/') || fileName.includes('controller')) {
    return 'controller';
  }
  if (lower.includes('/services/') || fileName.includes('service')) {
    return 'service';
  }
  if (
    lower.includes('/models/') ||
    lower.includes('/schemas/') ||
    lower.includes('/entities/') ||
    fileName.includes('model') ||
    fileName.includes('schema')
  ) {
    return 'model';
  }
  if (lower.includes('/middleware/') || fileName.includes('middleware')) {
    return 'middleware';
  }
  if (lower.includes('/hooks/') || /^use[A-Z]/.test(filePath.split('/').pop() || '')) {
    return 'hook';
  }
  if (lower.includes('/pages/') || fileName.endsWith('page.tsx') || fileName.endsWith('page.jsx')) {
    return 'page';
  }
  if (
    lower.includes('/components/') ||
    filePath.endsWith('.tsx') ||
    filePath.endsWith('.jsx') ||
    (exports.length > 0 && /return\s*\(\s*</.test(content))
  ) {
    return 'component';
  }
  if (lower.includes('/utils/') || lower.includes('/helpers/') || lower.includes('/lib/')) {
    return 'utility';
  }
  return 'unknown';
}

export function parseSourceFile(filePath: string, content: string): ParsedFileResult {
  const ext = getFileExtension(filePath);
  const fileName = filePath.split('/').pop() || filePath;
  const loc = content.split(/\r?\n/).length;

  try {
    const sourceFile = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true,
      getScriptKind(ext)
    );

    const imports = extractImports(sourceFile);
    const exports = extractExports(sourceFile);
    const { symbols, routes } = extractSymbols(sourceFile);
    const calls = extractCalls(sourceFile);

    const displaySymbols =
      symbols.length > 0
        ? symbols
        : exports.map((e) => e.name).slice(0, 12);

    const classification = classifyFile(filePath, exports, routes, content);

    return {
      path: filePath,
      fileName,
      fileType: ext.replace('.', '') || 'ts',
      loc,
      classification,
      imports,
      exports,
      symbols: displaySymbols,
      routes,
      calls,
    };
  } catch (err) {
    return {
      path: filePath,
      fileName,
      fileType: ext.replace('.', '') || 'ts',
      loc,
      classification: 'unknown',
      imports: [],
      exports: [],
      symbols: [],
      routes: [],
      calls: [],
      parseError: err instanceof Error ? err.message : 'AST parse failed',
    };
  }
}
