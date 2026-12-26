import { ts } from 'ts-morph';
import type { AnyObject } from 'yummies/types';
import { LINTERS_IGNORE } from '../templates/constants.js';
import type { BaseTmplParams, DataContractsCompiler } from '../types/index.js';
import { checkDataContracts } from './check-data-contracts.js';
import { projectSharedSchemas } from './project-shared-schemas.js';
import { sharedDeclaration } from './shared-declaration.js';

function declarationName(node: ts.Statement) {
  if (ts.isVariableStatement(node)) {
    return node.declarationList.declarations[0]?.name.getText();
  }
  if (
    ts.isTypeAliasDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isEnumDeclaration(node)
  ) {
    return node.name.text;
  }
}

function statements(text: string) {
  return ts.createSourceFile(
    'data-contracts.ts',
    text,
    ts.ScriptTarget.Latest,
    true,
  ).statements;
}

// Keep response components and operation aliases owned by the endpoint templates.
// Standalone output can also contain direction-specific models and inline enums.
// Pull in only dependencies of the selected models, without exporting helpers.
function mergeContracts(
  previous: string,
  compiled: string,
  models: Set<string>,
) {
  const selected = new Map<string, ts.Statement>();
  const legacy = statements(previous.replace(LINTERS_IGNORE, ''));
  for (const node of legacy) {
    const name = declarationName(node);
    if (name && models.has(name) && !ts.isVariableStatement(node)) {
      selected.set(name, node);
    }
  }
  const supplemental = legacy
    .filter((node) => !selected.has(declarationName(node) ?? ''))
    .map((node) => node.getFullText());

  const candidates = statements(compiled);
  const declarations = new Map<string, ts.Statement[]>();
  for (const node of candidates) {
    const name = declarationName(node);
    if (name) {
      const group = declarations.get(name) ?? [];
      group.push(node);
      declarations.set(name, group);
    }
  }

  // v13 may already supply an externally referenced model or a response
  // declaration under the same name as a standalone helper.
  const provided = new Set(legacy.map(declarationName));
  const required = new Set(selected.keys());
  const visit = (node: ts.Node) => {
    if (ts.isTypeReferenceNode(node) || ts.isTypeQueryNode(node)) {
      const ref = ts.isTypeReferenceNode(node) ? node.typeName : node.exprName;
      if (
        ts.isIdentifier(ref) &&
        declarations.has(ref.text) &&
        !provided.has(ref.text)
      )
        required.add(ref.text);
    }
    ts.forEachChild(node, visit);
  };
  // Set iteration includes dependencies added during the walk.
  for (const name of required) {
    const nodes = declarations.get(name);
    if (!nodes) throw new Error(`Missing standalone model ${name}`);
    nodes.forEach(visit);
  }

  const result: string[] = [];
  for (const node of candidates) {
    const name = declarationName(node);
    if (ts.isImportDeclaration(node)) result.push(node.getFullText());
    if (!name || !required.has(name)) continue;
    result.push(sharedDeclaration(node, selected.get(name)));
  }
  return [LINTERS_IGNORE, ...result, ...supplemental].join('\n');
}

export async function compileDataContracts(
  compile: DataContractsCompiler,
  schema: AnyObject,
  previous: string,
  params: BaseTmplParams,
  directory: string,
) {
  projectSharedSchemas(schema);
  const { formatModelName } = params.utils;
  const models = new Set(
    Object.keys(schema.components?.schemas ?? {}).map((name) =>
      formatModelName(name),
    ),
  );
  const result = await compile({
    source: { kind: 'document', value: schema },
    client: false,
    enumStyle: params.configuration.config.enumStyle,
    plugins: [
      {
        name: 'mobx-tanstack-query-api',
        proposeName({ role, suggested, source }) {
          if (role !== 'model') return;
          const name = /^\/components\/schemas\/([^/]+)$/.exec(
            source.pointer,
          )?.[1];
          return formatModelName(
            name ? name.replaceAll('~1', '/').replaceAll('~0', '~') : suggested,
          );
        },
        selectEnumStyle: ({ inline }) => (inline ? 'union' : undefined),
        mapScalar({ type, format }) {
          if (type === 'integer' && format === 'int64') return 'number';
          if (type === 'string' && format === 'byte') return 'Blob';
        },
      },
    ],
  });
  if (!result.ok) {
    const errors = result.diagnostics
      .filter((d) => d.severity !== 'warning')
      .map((d) =>
        [d.code, d.source?.pointer, d.message].filter(Boolean).join(' '),
      );
    throw new Error(`Standalone data contracts failed\n${errors.join('\n')}`);
  }
  const file = result.files.find((f) => f.path === 'index.ts');
  if (!file) throw new Error('Standalone compiler did not emit index.ts');
  const content = await params.formatTSContent(
    mergeContracts(previous, file.content, models),
  );
  checkDataContracts(previous, content, directory);
  return content;
}
