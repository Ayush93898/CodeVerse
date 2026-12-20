import ts from 'typescript';

export interface ExtractedCall {
  calleeObject?: string;
  calleeName: string;
  line: number;
  column: number;
}

export function extractCalls(sourceFile: ts.SourceFile): ExtractedCall[] {
  const calls: ExtractedCall[] = [];
  const seen = new Set<string>();

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const { line, character } = sourceFile.getLineAndCharacterOfPosition(
        node.getStart(sourceFile)
      );

      if (ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        if (name !== 'require') {
          const key = `fn:${name}`;
          if (!seen.has(key)) {
            seen.add(key);
            calls.push({
              calleeName: name,
              line: line + 1,
              column: character + 1,
            });
          }
        }
      } else if (
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression)
      ) {
        const obj = node.expression.expression.text;
        const prop = node.expression.name.text;
        // Skip common built-ins like console, Math, Object, Array, JSON, Promise
        if (!['console', 'Math', 'Object', 'Array', 'JSON', 'Promise', 'res', 'req'].includes(obj)) {
          const key = `method:${obj}.${prop}`;
          if (!seen.has(key)) {
            seen.add(key);
            calls.push({
              calleeObject: obj,
              calleeName: prop,
              line: line + 1,
              column: character + 1,
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return calls.slice(0, 100);
}
