import ts from 'typescript';
import { RelationshipType } from '@codeverse/shared';

export interface ExtractedImport {
  specifier: string;
  type: Extract<RelationshipType, 'IMPORTS' | 'RE_EXPORTS' | 'DYNAMIC_IMPORTS' | 'REQUIRES'>;
  line: number;
  column: number;
  importedNames: string[];
  localAlias?: string;
}

export function extractImports(sourceFile: ts.SourceFile): ExtractedImport[] {
  const imports: ExtractedImport[] = [];

  function getPos(node: ts.Node) {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile)
    );
    return { line: line + 1, column: character + 1 };
  }

  function visit(node: ts.Node) {
    // 1. ES import declaration
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const pos = getPos(node);
      const importedNames: string[] = [];
      let localAlias: string | undefined;

      const clause = node.importClause;
      if (clause) {
        if (clause.name) {
          importedNames.push('default');
          localAlias = clause.name.text;
        }
        if (clause.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            importedNames.push('*');
            localAlias = clause.namedBindings.name.text;
          } else if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              importedNames.push(el.propertyName ? el.propertyName.text : el.name.text);
            }
          }
        }
      }

      imports.push({
        specifier: node.moduleSpecifier.text,
        type: 'IMPORTS',
        line: pos.line,
        column: pos.column,
        importedNames,
        localAlias,
      });
    }

    // 2. Re-export declaration: export { ... } from '...' or export * from '...'
    else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const pos = getPos(node);
      const importedNames: string[] = [];
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) {
          importedNames.push(el.propertyName ? el.propertyName.text : el.name.text);
        }
      } else {
        importedNames.push('*');
      }

      imports.push({
        specifier: node.moduleSpecifier.text,
        type: 'RE_EXPORTS',
        line: pos.line,
        column: pos.column,
        importedNames,
      });
    }

    // 3. Dynamic import('...') or CommonJS require('...')
    else if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const firstArg = node.arguments[0];
      if (ts.isStringLiteral(firstArg)) {
        if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const pos = getPos(node);
          imports.push({
            specifier: firstArg.text,
            type: 'DYNAMIC_IMPORTS',
            line: pos.line,
            column: pos.column,
            importedNames: [],
          });
        } else if (
          ts.isIdentifier(node.expression) &&
          node.expression.text === 'require'
        ) {
          const pos = getPos(node);
          imports.push({
            specifier: firstArg.text,
            type: 'REQUIRES',
            line: pos.line,
            column: pos.column,
            importedNames: [],
          });
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return imports;
}
