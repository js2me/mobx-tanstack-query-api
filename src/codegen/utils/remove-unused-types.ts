import path from 'node:path';
import {
  type ExportedDeclarations,
  Node,
  Project,
  type SourceFile,
  SyntaxKind,
} from 'ts-morph';
import {
  type FilterOption,
  unpackFilterOption,
} from './unpack-filter-option.js';

export interface RemoveUnusedTypesParams {
  directory: string;
  keepTypes?: FilterOption<(typeName: string) => boolean>;
}

function outputProject(directory: string, includeExisting: boolean) {
  const project = new Project({ useInMemoryFileSystem: !includeExisting });
  if (includeExisting) {
    project.addSourceFilesAtPaths([
      path.join(directory, '**/*.ts'),
      path.join(directory, '**/*.tsx'),
    ]);
  }
  return project;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: iterative AST traversal
function pruneIteration(
  dataContractsSourceFile: SourceFile,
  keepTypes: RemoveUnusedTypesParams['keepTypes'],
) {
  const exportedDeclarations =
    dataContractsSourceFile.getExportedDeclarations();
  const candidateTypes = new Map<string, ExportedDeclarations[]>();

  for (const [name, declarations] of exportedDeclarations) {
    const validDeclarations = declarations.filter(
      (decl) =>
        decl.getKind() === SyntaxKind.InterfaceDeclaration ||
        decl.getKind() === SyntaxKind.TypeAliasDeclaration ||
        decl.getKind() === SyntaxKind.EnumDeclaration,
    );

    if (validDeclarations.length > 0) {
      candidateTypes.set(name, validDeclarations);
    }
  }

  if (candidateTypes.size === 0) return 0;

  for (const typeAlias of dataContractsSourceFile.getTypeAliases()) {
    const typeNode = typeAlias.getTypeNode();
    if (!typeNode || !Node.isTypeReference(typeNode)) {
      continue;
    }

    const referencedTypeName = typeNode.getTypeName().getText();
    if (
      referencedTypeName.endsWith('DC') &&
      !candidateTypes.has(referencedTypeName)
    ) {
      typeAlias.setType('any');
    }
  }

  const usedTypes = new Set<string>();
  const externalFiles = dataContractsSourceFile
    .getProject()
    .getSourceFiles()
    .filter((sf) => sf !== dataContractsSourceFile);

  for (const file of externalFiles) {
    const identifiers = file.getDescendantsOfKind(SyntaxKind.Identifier);
    for (const identifier of identifiers) {
      const name = identifier.getText();
      if (candidateTypes.has(name)) {
        usedTypes.add(name);
      }
    }

    const memberAccessExpressions = file.getDescendantsOfKind(
      SyntaxKind.PropertyAccessExpression,
    );
    for (const expr of memberAccessExpressions) {
      const expression = expr.getExpression();
      if (Node.isIdentifier(expression)) {
        const name = expression.getText();
        if (candidateTypes.has(name)) {
          usedTypes.add(name);
        }
      }
    }
  }

  const dependencyGraph = new Map<string, Set<string>>();

  for (const [name, declarations] of candidateTypes) {
    const dependencies = new Set<string>();

    for (const decl of declarations) {
      const typeReferences = decl.getDescendantsOfKind(
        SyntaxKind.TypeReference,
      );
      for (const ref of typeReferences) {
        const typeName = ref.getTypeName().getText();
        if (candidateTypes.has(typeName)) {
          dependencies.add(typeName);
        }
      }

      if (decl.getKind() === SyntaxKind.EnumDeclaration) {
        const initializers = decl.getDescendantsOfKind(SyntaxKind.Identifier);
        for (const init of initializers) {
          const text = init.getText();
          if (candidateTypes.has(text)) {
            dependencies.add(text);
          }
        }
      }
    }

    dependencyGraph.set(name, dependencies);
  }

  const queue = Array.from(usedTypes);
  const visited = new Set(usedTypes);

  while (queue.length > 0) {
    const current = queue.shift()!;

    if (dependencyGraph.has(current)) {
      for (const dep of dependencyGraph.get(current)!) {
        if (!visited.has(dep)) {
          visited.add(dep);
          usedTypes.add(dep);
          queue.push(dep);
        }
      }
    }
  }

  let removedCount = 0;

  const isKeepType = unpackFilterOption(keepTypes, (name) => name, false);

  for (const [name, declarations] of candidateTypes) {
    if (usedTypes.has(name)) continue;

    for (const decl of declarations) {
      if ('remove' in decl && !isKeepType(name)) {
        decl.remove();
        removedCount++;
      }
    }
  }

  return removedCount;
}

function prune(
  source: SourceFile,
  keepTypes: RemoveUnusedTypesParams['keepTypes'],
) {
  // Removing a declaration can expose a broken alias on the next pass.
  while (pruneIteration(source, keepTypes) > 0) {
    // Repeat until no more declarations are removed.
  }
}

/** Preview the legacy output before checking a replacement, without saving it. */
export async function pruneDataContracts(
  content: string,
  files: ReadonlyMap<string, string>,
  {
    directory,
    keepTypes,
    includeExisting,
  }: RemoveUnusedTypesParams & { includeExisting: boolean },
): Promise<string> {
  const project = outputProject(directory, includeExisting);
  for (const [filename, text] of files) {
    if (filename.endsWith('.ts') || filename.endsWith('.tsx')) {
      project.createSourceFile(filename, text, { overwrite: true });
    }
  }

  const source = project.createSourceFile(
    path.resolve(directory, 'data-contracts.ts'),
    content,
    { overwrite: true },
  );
  prune(source, keepTypes);
  return source.getFullText();
}

export const removeUnusedTypes = async ({
  directory,
  keepTypes,
}: RemoveUnusedTypesParams) => {
  const project = outputProject(directory, true);
  const source = project.getSourceFile(
    path.resolve(directory, 'data-contracts.ts'),
  );
  if (!source) return;
  prune(source, keepTypes);
  if (!source.isSaved()) await source.save();
};
