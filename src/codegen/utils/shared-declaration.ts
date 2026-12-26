import { ts } from 'ts-morph';

const printer = ts.createPrinter();

// Match untyped slots by property path. Only a slot that already allowed any
// can keep that type when the standalone compiler chooses unknown.
function fieldPath(node: ts.Node) {
  const keys: string[] = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isArrayTypeNode(parent)) keys.push('[]');
    if (
      ts.isIndexSignatureDeclaration(parent) ||
      (ts.isTypeReferenceNode(parent) && parent.typeName.getText() === 'Record')
    )
      keys.push('{}');
    if (ts.isPropertySignature(parent)) {
      const { name } = parent;
      keys.push(
        `.${ts.isComputedPropertyName(name) ? name.getText() : name.text}`,
      );
    }
  }
  return JSON.stringify(keys);
}

function sharedObject(
  original?: ts.Statement,
): ts.TransformerFactory<ts.Statement> {
  const untyped = new Set<string>();
  const dictionaries = new Set<string>();
  const readOnly = new Set<string>();
  const collect = (node: ts.Node) => {
    if (
      ts.isPropertySignature(node) &&
      node.type &&
      node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ReadonlyKeyword)
    ) {
      readOnly.add(fieldPath(node.type));
    }
    if (node.kind === ts.SyntaxKind.AnyKeyword) untyped.add(fieldPath(node));
    if (
      ts.isTypeReferenceNode(node) &&
      node.typeName.getText() === 'Record' &&
      node.typeArguments?.[0]?.kind === ts.SyntaxKind.StringKeyword &&
      node.typeArguments[1]?.kind === ts.SyntaxKind.AnyKeyword
    )
      dictionaries.add(fieldPath(node));
    ts.forEachChild(node, collect);
  };
  if (original) collect(original);

  return (context) => {
    const visit: ts.Visitor = (node) => {
      if (
        node.kind === ts.SyntaxKind.UnknownKeyword &&
        untyped.has(fieldPath(node))
      ) {
        return ts.factory.createKeywordTypeNode(ts.SyntaxKind.AnyKeyword);
      }
      if (
        node.kind === ts.SyntaxKind.ObjectKeyword &&
        dictionaries.has(fieldPath(node))
      ) {
        return ts.factory.createTypeReferenceNode('Record', [
          ts.factory.createKeywordTypeNode(ts.SyntaxKind.StringKeyword),
          ts.factory.createKeywordTypeNode(ts.SyntaxKind.AnyKeyword),
        ]);
      }
      // The standalone compiler brands open objects to exclude arrays. Exposing
      // that marker changes keyof, including consumers' Record<keyof Model, T>.
      if (
        ts.isPropertySignature(node) &&
        ts.isComputedPropertyName(node.name) &&
        node.name.expression.getText() === 'Symbol.iterator' &&
        node.questionToken &&
        node.type?.kind === ts.SyntaxKind.NeverKeyword
      )
        return undefined;
      if (
        ts.isIntersectionTypeNode(node) &&
        node.types.length === 2 &&
        node.types[0].kind === ts.SyntaxKind.ObjectKeyword &&
        ts.isTypeLiteralNode(node.types[1])
      ) {
        return ts.visitEachChild(node.types[1], visit, context);
      }
      if (
        ts.isPropertySignature(node) &&
        node.type &&
        readOnly.has(fieldPath(node.type))
      ) {
        return ts.factory.updatePropertySignature(
          node,
          [ts.factory.createModifier(ts.SyntaxKind.ReadonlyKeyword)],
          node.name,
          node.questionToken,
          ts.visitNode(node.type, visit, ts.isTypeNode),
        );
      }
      return ts.visitEachChild(node, visit, context);
    };
    return (node: ts.Statement) => ts.visitEachChild(node, visit, context);
  };
}

export function sharedDeclaration(node: ts.Statement, original?: ts.Statement) {
  const result = ts.transform(node, [sharedObject(original)]);
  let [statement] = result.transformed;
  const { factory } = ts;
  if (
    original &&
    ts.isInterfaceDeclaration(original) &&
    ts.isTypeAliasDeclaration(statement) &&
    ts.isTypeLiteralNode(statement.type)
  ) {
    statement = factory.createInterfaceDeclaration(
      statement.modifiers,
      statement.name,
      statement.typeParameters,
      undefined,
      statement.type.members,
    );
    ts.setOriginalNode(ts.setTextRange(statement, node), node);
  }
  if (!original && ts.canHaveModifiers(statement)) {
    statement = factory.replaceModifiers(
      statement,
      ts
        .getModifiers(statement)
        ?.filter((m) => m.kind !== ts.SyntaxKind.ExportKeyword),
    ) as ts.Statement;
  }
  const text = printer.printNode(
    ts.EmitHint.Unspecified,
    statement,
    node.getSourceFile(),
  );
  result.dispose();
  return text;
}
