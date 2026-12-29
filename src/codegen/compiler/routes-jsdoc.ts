import { ts } from 'ts-morph';

// Only inline responses are printed verbatim in @responses. Keep the SDK's
// historical layout there without changing the types used by status maps.
export function formatResponseType(type: string) {
  const compact = (text: string) =>
    text.replace(/^Record<string, /, 'Record<string,');
  if (!type.includes('{\n')) return compact(type);
  const file = ts.createSourceFile(
    'response.ts',
    `type Response = ${type}`,
    ts.ScriptTarget.Latest,
    true,
  );
  const declaration = file.statements[0];
  if (!ts.isTypeAliasDeclaration(declaration)) return type;

  function format(node: ts.TypeNode): string {
    if (ts.isArrayTypeNode(node)) {
      const element = node.elementType;
      return ts.isParenthesizedTypeNode(element)
        ? `${format(element)}[]`
        : `(${format(element)})[]`;
    }
    if (ts.isParenthesizedTypeNode(node)) return `(${format(node.type)})`;
    if (ts.isIntersectionTypeNode(node))
      return `(${node.types.map(format).join(' & ')})`;
    if (!ts.isTypeLiteralNode(node)) return compact(node.getText());

    const lines: string[] = [];
    for (const field of node.members) {
      if (!ts.isPropertySignature(field) || !field.type) return node.getText();
      const comment = file.text.slice(field.pos, field.getStart()).trim();
      if (comment) lines.push(comment.replace(/^/gm, '  '));
      const name = file.text.slice(field.getStart(), field.type.getStart());
      lines.push(`    ${name}${format(field.type)},`);
    }
    return `{\n${lines.join('\n')}\n\n}`;
  }
  return format(declaration.type);
}
