import type { ModelView, ProgramView } from 'swagger-typescript-api';
import { ts } from 'ts-morph';

export const pointerKey = (key: string) =>
  key.replaceAll('~', '~0').replaceAll('/', '~1');

export function members(type?: ts.TypeNode): ts.TypeLiteralNode | undefined {
  if (!type) return undefined;
  if (ts.isTypeLiteralNode(type)) return type;
  if (ts.isParenthesizedTypeNode(type)) return members(type.type);
  // Open object types are marked by the compiler to exclude arrays.
  if (
    ts.isIntersectionTypeNode(type) &&
    type.types.length === 2 &&
    type.types[0].kind === ts.SyntaxKind.ObjectKeyword
  ) {
    return members(type.types[1]);
  }
}

export function fields(type?: ts.TypeNode) {
  const result = new Map<string, ts.PropertySignature>();
  for (const field of members(type)?.members ?? []) {
    if (
      ts.isPropertySignature(field) &&
      !ts.isComputedPropertyName(field.name)
    ) {
      result.set(field.name.text, field);
    }
  }
  return result;
}

// The standalone program contains both shared models and operation-local
// declarations. Keep references to the former and inline the latter in each
// endpoint file instead of exporting the compiler's transport helpers.
function indexDeclarations(program: ProgramView) {
  const aliases = new Map<string, ts.TypeNode>();
  const enums = new Map<
    string,
    ts.EnumDeclaration | ts.ObjectLiteralExpression
  >();

  for (const file of program.files) {
    if (!['index.ts', 'contracts.ts'].includes(file.path)) continue;
    const source = ts.createSourceFile(
      file.path,
      file.content,
      ts.ScriptTarget.Latest,
      true,
    );
    for (const node of source.statements) {
      if (ts.isTypeAliasDeclaration(node))
        aliases.set(node.name.text, node.type);
      if (ts.isEnumDeclaration(node)) enums.set(node.name.text, node);
      if (!ts.isVariableStatement(node)) continue;
      for (const declaration of node.declarationList.declarations) {
        const init = declaration.initializer;
        if (!init) continue;
        const value = ts.isAsExpression(init) ? init.expression : init;
        if (ts.isObjectLiteralExpression(value)) {
          enums.set(declaration.name.getText(), value);
        }
      }
    }
  }

  return { aliases, enums };
}

export function modelProgram(program: ProgramView) {
  const { aliases, enums } = indexDeclarations(program);
  const models = new Map<string, ModelView>();
  const pointers = new Map<string, ts.TypeNode>();
  for (const model of program.models) {
    const path = model.source.pointer.replace(
      /^\/definitions\//,
      '/components/schemas/',
    );
    if (model.direction === 'input' || models.has(path)) continue;
    models.set(path, model);
    const type = aliases.get(model.name);
    if (type) pointers.set(path, type);
  }

  for (const operation of program.operations) {
    const path = operation.source.pointer;
    const input = aliases.get(operation.inputTypeName);
    const slots = fields(input);
    indexParameters(path, slots, pointers);
    const body = slots.get('body')?.type;
    if (body && operation.requestBody?.content.length === 1) {
      const mime = pointerKey(operation.requestBody.content[0].contentType);
      pointers.set(`${path}/requestBody/content/${mime}/schema`, body);
    }
    const result = aliases.get(operation.resultTypeName);
    if (result) indexResponses(result, path, pointers);
  }

  return { aliases, enums, models, pointers };
}

function indexParameters(
  path: string,
  slots: Map<string, ts.PropertySignature>,
  pointers: Map<string, ts.TypeNode>,
) {
  for (const [location, field] of Object.entries({
    path: 'path',
    query: 'query',
    header: 'headers',
    cookie: 'cookies',
  })) {
    const node = slots.get(field)?.type;
    if (!node) continue;
    const key = `${path}/${location}`;
    pointers.set(key, node);
    for (const [name, parameter] of fields(node)) {
      if (parameter.type)
        pointers.set(`${key}/${pointerKey(name)}`, parameter.type);
    }
  }
}

// OperationContract embeds a public TypeScript lookup expression. Read the
// underlying Decoded<Mime, Data> node instead so there is no Contracts import.
function indexResponses(
  type: ts.TypeNode,
  path: string,
  pointers: Map<string, ts.TypeNode>,
) {
  for (const arm of ts.isUnionTypeNode(type) ? type.types : [type]) {
    if (!ts.isTypeReferenceNode(arm) || arm.typeName.getText() !== 'HttpCase')
      continue;
    const [status, , body] = arm.typeArguments ?? [];
    if (
      !body ||
      !status ||
      !ts.isLiteralTypeNode(status) ||
      !ts.isStringLiteral(status.literal)
    )
      continue;
    for (const item of ts.isUnionTypeNode(body) ? body.types : [body]) {
      if (
        !ts.isTypeReferenceNode(item) ||
        item.typeName.getText() !== 'Decoded'
      )
        continue;
      const [mime, content] = item.typeArguments ?? [];
      if (
        content &&
        mime &&
        ts.isLiteralTypeNode(mime) &&
        ts.isStringLiteral(mime.literal)
      ) {
        pointers.set(
          `${path}/responses/${status.literal.text}/content/${pointerKey(mime.literal.text)}/schema`,
          content,
        );
      }
    }
  }
}
