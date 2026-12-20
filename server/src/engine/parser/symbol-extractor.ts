import ts from 'typescript';

export interface ExtractedRoute {
  method: string;
  routePath: string;
  handlerObject?: string;
  handlerName: string;
  line: number;
}

export interface SymbolExtractionResult {
  symbols: string[];
  routes: ExtractedRoute[];
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'use']);

export function extractSymbols(sourceFile: ts.SourceFile): SymbolExtractionResult {
  const symbols = new Set<string>();
  const routes: ExtractedRoute[] = [];

  for (const stmt of sourceFile.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      symbols.add(`${stmt.name.text}()`);
    } else if (ts.isClassDeclaration(stmt) && stmt.name) {
      symbols.add(stmt.name.text);
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          const init = decl.initializer;
          if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
            symbols.add(`${decl.name.text}()`);
          } else if (
            init &&
            ts.isCallExpression(init) &&
            ts.isIdentifier(init.expression) &&
            init.expression.text === 'Router'
          ) {
            symbols.add(decl.name.text);
          }
        }
      }
    }
  }

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const methodName = node.expression.name.text.toLowerCase();
      const targetName = ts.isIdentifier(node.expression.expression)
        ? node.expression.expression.text.toLowerCase()
        : '';

      if (
        HTTP_METHODS.has(methodName) &&
        (targetName.includes('router') || targetName === 'app' || targetName.endsWith('routes')) &&
        node.arguments.length >= 2 &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        const routePath = node.arguments[0].text;
        const handlerArg = node.arguments[node.arguments.length - 1];
        const line =
          sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;

        if (ts.isPropertyAccessExpression(handlerArg) && ts.isIdentifier(handlerArg.expression)) {
          routes.push({
            method: methodName.toUpperCase(),
            routePath,
            handlerObject: handlerArg.expression.text,
            handlerName: handlerArg.name.text,
            line,
          });
        } else if (ts.isIdentifier(handlerArg)) {
          routes.push({
            method: methodName.toUpperCase(),
            routePath,
            handlerName: handlerArg.text,
            line,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return {
    symbols: Array.from(symbols).slice(0, 24),
    routes,
  };
}
