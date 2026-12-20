import ts from 'typescript';

export interface ExtractedExport {
  name: string;
  kind: 'function' | 'class' | 'variable' | 'type' | 'default' | 're-export';
  line: number;
}

function hasExportModifier(node: ts.Node): boolean {
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  return Boolean(modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function hasDefaultModifier(node: ts.Node): boolean {
  const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
  return Boolean(modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword));
}

export function extractExports(sourceFile: ts.SourceFile): ExtractedExport[] {
  const exports: ExtractedExport[] = [];

  function getLine(node: ts.Node): number {
    return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
  }

  for (const stmt of sourceFile.statements) {
    if (ts.isFunctionDeclaration(stmt) && hasExportModifier(stmt)) {
      exports.push({
        name: stmt.name ? `${stmt.name.text}()` : hasDefaultModifier(stmt) ? 'default' : 'anonymous()',
        kind: hasDefaultModifier(stmt) ? 'default' : 'function',
        line: getLine(stmt),
      });
    } else if (ts.isClassDeclaration(stmt) && hasExportModifier(stmt)) {
      exports.push({
        name: stmt.name ? stmt.name.text : 'default',
        kind: hasDefaultModifier(stmt) ? 'default' : 'class',
        line: getLine(stmt),
      });
    } else if (ts.isVariableStatement(stmt) && hasExportModifier(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          const isFn =
            decl.initializer &&
            (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer));
          exports.push({
            name: isFn ? `${decl.name.text}()` : decl.name.text,
            kind: isFn ? 'function' : 'variable',
            line: getLine(decl),
          });
        }
      }
    } else if (
      (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt) || ts.isEnumDeclaration(stmt)) &&
      hasExportModifier(stmt)
    ) {
      exports.push({
        name: stmt.name.text,
        kind: 'type',
        line: getLine(stmt),
      });
    } else if (ts.isExportAssignment(stmt)) {
      exports.push({
        name: ts.isIdentifier(stmt.expression) ? stmt.expression.text : 'default',
        kind: 'default',
        line: getLine(stmt),
      });
    } else if (ts.isExportDeclaration(stmt)) {
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          exports.push({
            name: el.name.text,
            kind: stmt.moduleSpecifier ? 're-export' : 'variable',
            line: getLine(el),
          });
        }
      } else if (stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
        exports.push({
          name: `* from ${stmt.moduleSpecifier.text}`,
          kind: 're-export',
          line: getLine(stmt),
        });
      }
    }
  }

  return exports;
}
